import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Plugin } from "vite";
import { verifyRulePacks } from "./check-rulepack.mjs";

export const CACHE_PREFIX = "renjing-xlr-";

export const STATIC_PRECACHE = [
  "",
  "index.html",
  "manifest.webmanifest",
  "brand-mark.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
] as const;

export interface BuildInfo {
  appVersion: string;
  ruleId: string;
  verified: boolean;
}

/** 构建期生成 sw.js：缓存名带产物哈希，发布新版本时触发更新并只清理本项目的旧缓存。 */
export function swSource(version: string, base: string, precache: readonly string[]): string {
  return `const BASE = ${JSON.stringify(base)};
const CACHE = "${CACHE_PREFIX}${version}";
const STAGING = CACHE + "-installing";
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STAGING).then(async (cache) => {
      // reload 绕过 HTTP 缓存，避免发布后仍把旧 HTML/资源装进新版本缓存。
      const requests = PRECACHE.map((url) => new Request(url, { cache: "reload" }));
      const results = await Promise.allSettled(requests.map((request) => cache.add(request)));
      if (results.some((result) => result.status === "rejected")) {
        // 任一资源缓存失败即拒绝安装：暂存缓存不参与 fetch，已有完好版本原样保留。
        await caches.delete(STAGING);
        throw new Error("precache failed");
      }
      const target = await caches.open(CACHE);
      const keys = await cache.keys();
      await Promise.all(keys.map(async (request) => target.put(request, await cache.match(request))));
      await caches.delete(STAGING);
      await self.skipWaiting();
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("${CACHE_PREFIX}") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  if (new URL(request.url).origin !== self.location.origin) return;

  // 导航网络优先：新版本发布后刷新即见，离线再回退缓存。
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached ?? caches.match(BASE + "index.html"))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      // 非导航请求（JS/CSS/图标等）离线且未命中：只能返回网络错误，
      // 严禁把 index.html 当作脚本/样式返回（会造成 MIME 错配与静默白屏）。
      return fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => Response.error());
    }),
  );
});
`;
}

export interface BuildPluginOptions {
  root: string;
  base: string;
  appVersion: string;
  allowUnverified: boolean;
  /** 仅供测试注入规则包列表；生产构建省略，闸门默认读取 ALL_RULE_PACKS。 */
  packs?: readonly unknown[];
}

/**
 * 闸门 + SW + 产物元数据共用一个 post 插件：
 * 默认构建必然经过 buildStart 的规则包校验；只有显式设置预览环境变量才放行未核验包。
 */
export function createBuildPlugin(options: BuildPluginOptions): Plugin {
  const { root, base, appVersion, allowUnverified, packs } = options;
  let outDir = join(root, "dist");
  let buildInfo: BuildInfo = { appVersion, ruleId: "", verified: false };
  let precache: string[] = [];

  return {
    name: "renjing-xlr-build",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    async buildStart() {
      const gate = await verifyRulePacks({ allowUnverified, packs });
      if (gate.failures.length > 0) {
        throw new Error(`规则包闸门未通过（${gate.failures.length} 项）：${gate.failures.join("、")}`);
      }
      buildInfo = { appVersion, ruleId: gate.ruleId, verified: gate.verified };
    },
    generateBundle(_bundleOptions, bundle) {
      const assets = Object.keys(bundle)
        .filter((name) => /\.(?:js|css)$/.test(name) && name !== "build-info.json" && name !== "sw.js")
        .sort();
      const entry = bundle["index.html"];
      const html = entry !== undefined && entry.type === "asset" ? String(entry.source) : "";
      const version = createHash("sha256")
        .update(JSON.stringify({ assets, html, base, appVersion }))
        .digest("hex")
        .slice(0, 12);
      precache = [
        ...STATIC_PRECACHE.map((path) => `${base}${path}`),
        ...assets.map((name) => `${base}${name}`),
      ];

      // build-info.json 供 CI 断言，不列入 PRECACHE，不随应用外壳预缓存。
      this.emitFile({
        type: "asset",
        fileName: "build-info.json",
        source: `${JSON.stringify(buildInfo, null, 2)}\n`,
      });
      this.emitFile({ type: "asset", fileName: "sw.js", source: swSource(version, base, precache) });
    },
    closeBundle() {
      for (const url of precache) {
        const relative = url.startsWith(base) ? url.slice(base.length) : "";
        const file = relative === "" ? "index.html" : relative;
        if (!existsSync(join(outDir, file))) {
          throw new Error(`PRECACHE 声明的 ${url} 在构建产物中不存在（${file}）`);
        }
      }
    },
  };
}

/** 从 public/_headers 取唯一 CSP 真源；meta 不支持 frame-ancestors，导出只用 blob: 下载链接不取资源，故不加 blob:。 */
export function cspFromHeaders(root: string): string {
  const source = readFileSync(join(root, "public", "_headers"), "utf8");
  const line = source
    .split("\n")
    .map((text) => text.trim())
    .find((text) => /^Content-Security-Policy:/i.test(text));
  if (!line) throw new Error("public/_headers 缺少 Content-Security-Policy");
  const value = line.slice(line.indexOf(":") + 1).trim();
  return value
    .split(";")
    .map((directive) => directive.trim())
    .filter((directive) => directive.length > 0 && !/^frame-ancestors\b/i.test(directive))
    .join("; ");
}

export function escapeAttribute(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

/** 站点 URL 与页面级 CSP 注入：CSP 只在 build 生效，Cloudflare 的 _headers 保持原样。 */
export function htmlMetadataPlugins(siteUrl: string, csp: string): Plugin[] {
  return [
    {
      name: "renjing-xlr-site-url",
      transformIndexHtml(html) {
        return html.replaceAll("__SITE_URL__", escapeAttribute(siteUrl));
      },
    },
    {
      name: "renjing-xlr-csp-meta",
      apply: "build",
      transformIndexHtml: {
        order: "post",
        handler(html) {
          const meta = `    <meta http-equiv="Content-Security-Policy" content="${escapeAttribute(csp)}" />\n`;
          return html.replace("  </head>", `${meta}  </head>`);
        },
      },
    },
  ];
}
