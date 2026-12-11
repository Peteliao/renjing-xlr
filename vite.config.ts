import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import { createBuildPlugin, cspFromHeaders, htmlMetadataPlugins } from "./scripts/build-plugin.ts";

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string };
const DEFAULT_SITE_URL = "https://peteliao.github.io/renjing-xlr/";
const PREVIEW_FLAG = "VITE_ALLOW_UNVERIFIED_RULES";

function normalizeBase(raw: string | undefined): string {
  if (!raw || raw === "/") return "/";
  return `/${raw.replace(/^\/+|\/+$/g, "")}/`;
}

function normalizeSiteUrl(raw: string | undefined): string {
  if (!raw) return DEFAULT_SITE_URL;
  return raw.endsWith("/") ? raw : `${raw}/`;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const base = normalizeBase(env.VITE_BASE);
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL);
  const allowUnverified = ["1", "true"].includes((env[PREVIEW_FLAG] ?? "").toLowerCase());

  return {
    base,
    plugins: [
      vue(),
      ...htmlMetadataPlugins(siteUrl, cspFromHeaders(root)),
      createBuildPlugin({ root, base, appVersion: pkg.version, allowUnverified }),
    ],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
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
