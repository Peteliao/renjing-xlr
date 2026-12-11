import { afterEach, describe, expect, it, vi } from "vitest";
import { newId } from "../../src/core/random/newId";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("newId", () => {
  it("有 crypto 时生成 UUIDv4", () => {
    expect(newId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(newId()).not.toBe(newId());
  });

  it("无 crypto 时退化为非随机 ID，不抛错且不重复", () => {
    vi.stubGlobal("crypto", undefined);
    const first = newId();
    const second = newId();
    expect(first.startsWith("t-")).toBe(true);
    expect(second.startsWith("t-")).toBe(true);
    expect(first).not.toBe(second);
  });

  it("crypto 存在但缺 getRandomValues 时同样退化", () => {
    vi.stubGlobal("crypto", {});
    expect(newId().startsWith("t-")).toBe(true);
  });
});
