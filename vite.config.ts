import { createHash } from "node:crypto";
import vue from "@vitejs/plugin-vue";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

const STATIC_PRECACHE = [
  "",
  "index.html",
  "manifest.webmanifest",
  "标徽.svg",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
];

function normalizeBase(raw: string | undefined): string {
  if (!raw || raw === "/") return "/";
  return `/${raw.replace(/^\/+|\/+$/g, "")}/`;
}

/** 构建期生成 sw.js：缓存名带产物哈希，发布新版本时触发更新并清理旧缓存。 */
function swSource(version: string, base: string, precache: readonly string[]): string {
  return `const BASE = ${JSON.stringify(base)};
const CACHE = "xiaoliuren-${version}";
const STAGING = CACHE + "-installing";
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STAGING).then(async (cache) => {
      const results = await Promise.allSettled(PRECACHE.map((url) => cache.add(url)));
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
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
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

function serviceWorkerPlugin(base: string): Plugin {
  return {
    name: "xiaoliuren-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter((name) => /\.(?:js|css)$/.test(name))
        .sort();
      const entry = bundle["index.html"];
      const html = entry !== undefined && entry.type === "asset" ? String(entry.source) : "";
      const version = createHash("sha256")
        .update(JSON.stringify(assets) + html + base)
        .digest("hex")
        .slice(0, 12);
      const precache = [
        ...STATIC_PRECACHE.map((path) => `${base}${path}`),
        ...assets.map((name) => `${base}${name}`),
      ];

      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: swSource(version, base, precache),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const base = normalizeBase(loadEnv(mode, process.cwd(), "VITE_").VITE_BASE);
  return {
    base,
    plugins: [vue(), serviceWorkerPlugin(base)],
    build: {
      target: "es2022",
      // CSP script-src 'self'：去掉 Vite 默认注入的 modulepreload 内联脚本
      modulePreload: { polyfill: false },
    },
    test: {
      environment: "node",
      include: ["tests/**/*.test.ts"],
    },
  };
});
