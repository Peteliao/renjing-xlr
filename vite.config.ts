import { createHash } from "node:crypto";
import vue from "@vitejs/plugin-vue";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const STATIC_PRECACHE = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

/** 构建期生成 sw.js：缓存名带产物哈希，发布新版本时触发更新并清理旧缓存。 */
function swSource(version: string, precache: readonly string[]): string {
  return `const CACHE = "xiaoliuren-${version}";
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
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
        .catch(() => caches.match(request).then((cached) => cached ?? caches.match("/index.html"))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            void caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached ?? caches.match("/index.html"));
      return cached ?? network;
    }),
  );
});
`;
}

function serviceWorkerPlugin(): Plugin {
  return {
    name: "xiaoliuren-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle)
        .filter((name) => /\.(?:js|css)$/.test(name))
        .sort()
        .map((name) => `/${name}`);
      const entry = bundle["index.html"];
      const html = entry !== undefined && entry.type === "asset" ? String(entry.source) : "";
      const version = createHash("sha256")
        .update(JSON.stringify(assets) + html)
        .digest("hex")
        .slice(0, 12);

      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: swSource(version, [...STATIC_PRECACHE, ...assets]),
      });
    },
  };
}

export default defineConfig({
  plugins: [vue(), serviceWorkerPlugin()],
  build: {
    target: "es2022",
    // CSP script-src 'self'：去掉 Vite 默认注入的 modulepreload 内联脚本
    modulePreload: { polyfill: false },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
