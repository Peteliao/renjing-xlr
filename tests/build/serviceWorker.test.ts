import type { Plugin } from "vite";
import { describe, expect, it } from "vitest";
import { ALL_RULE_PACKS } from "../../src/core/divination/rules";
import { createBuildPlugin } from "../../scripts/build-plugin.ts";
import { verifyRulePacks } from "../../scripts/check-rulepack.mjs";

interface EmittedFile {
  fileName?: string;
  source?: string | Uint8Array;
}

function buildPlugin(packs?: readonly unknown[]): Plugin {
  return createBuildPlugin({
    root: process.cwd(),
    base: "/",
    appVersion: "1.0.0",
    allowUnverified: false,
    packs,
  });
}

function emitContext(emitted: { fileName: string; source: string }[]): unknown {
  return {
    emitFile(file: EmittedFile) {
      emitted.push({ fileName: String(file.fileName), source: String(file.source) });
      return String(file.fileName);
    },
  };
}

function bundleWithHtml(html: string): Record<string, unknown> {
  return {
    "index.html": { type: "asset", fileName: "index.html", source: html },
    "assets/chunk.js": { type: "chunk", fileName: "assets/chunk.js", code: "export {};" },
  };
}

async function generate(html: string): Promise<{ sw: string; files: Record<string, string> }> {
  const plugin = buildPlugin();
  const emitted: { fileName: string; source: string }[] = [];
  const context = emitContext(emitted);
  const start = plugin.buildStart as unknown as (this: unknown) => unknown | Promise<unknown>;
  await start.call(context);
  const hook = plugin.generateBundle as unknown as (
    this: unknown,
    options: unknown,
    bundle: Record<string, unknown>,
    isWrite: boolean,
  ) => unknown | Promise<unknown>;
  await hook.call(context, {}, bundleWithHtml(html), false);
  const files = Object.fromEntries(emitted.map((file) => [file.fileName, file.source]));
  return { sw: files["sw.js"] ?? "", files };
}

function versionOf(sw: string): string {
  return sw.match(/const CACHE = "renjing-xlr-([0-9a-f]+)";/)?.[1] ?? "";
}

describe("构建插件与 Service Worker", () => {
  it("SW 插件为 post，确保 HTML 已生成并参与版本哈希", () => {
    expect(buildPlugin().enforce).toBe("post");
  });

  it("仅修改 index.html 也会让生成的 SW 版本号变化", async () => {
    const first = await generate("<!doctype html><html><body>A</body></html>");
    const second = await generate("<!doctype html><html><body>B</body></html>");

    expect(versionOf(first.sw)).toMatch(/^[0-9a-f]{12}$/);
    expect(versionOf(second.sw)).toBeTruthy();
    expect(versionOf(first.sw)).not.toBe(versionOf(second.sw));
  });

  it("缓存名只清理本项目前缀，预缓存使用 reload 请求", async () => {
    const { sw } = await generate("<!doctype html>");
    expect(sw).toContain('key.startsWith("renjing-xlr-")');
    expect(sw).toContain('new Request(url, { cache: "reload" })');
    expect(sw).not.toContain('cache.add(url)');
  });

  it("build-info.json 参与发布但不列入 PRECACHE", async () => {
    const { sw, files } = await generate("<!doctype html>");
    expect(JSON.parse(files["build-info.json"])).toMatchObject({
      appVersion: "1.0.0",
      verified: true,
    });
    expect(sw).not.toContain("build-info.json");
  });

  it("正式闸门覆盖全部三个内置规则包", async () => {
    const lines: string[] = [];
    const result = await verifyRulePacks({ log: (line) => lines.push(line) });
    expect(result.failures).toEqual([]);
    expect(result.verified).toBe(true);
    expect(result.packIds).toEqual(["xiaoliu-v1", "xiaoliu-v1.1", "jiushen-v1"]);
    expect(lines.join("\n")).toContain("全部 3 个内置规则包已核验");
  });

  it("jiushen-v1 被改回未核验时正式构建必须失败", async () => {
    const packs = ALL_RULE_PACKS.map((pack) =>
      pack.id === "jiushen-v1" ? { ...pack, verified: false } : pack,
    );
    const start = buildPlugin(packs).buildStart as unknown as (this: unknown) => unknown | Promise<unknown>;
    await expect(start.call({})).rejects.toThrow(/jiushen-v1.*verified !== true/);
  });

  it("ALL_RULE_PACKS 缺少 jiushen-v1 时正式构建也必须失败", async () => {
    const packs = ALL_RULE_PACKS.filter((pack) => pack.id !== "jiushen-v1");
    const start = buildPlugin(packs).buildStart as unknown as (this: unknown) => unknown | Promise<unknown>;
    await expect(start.call({})).rejects.toThrow(/必需规则包 jiushen-v1 未在 ALL_RULE_PACKS 中注册/);
  });
});
