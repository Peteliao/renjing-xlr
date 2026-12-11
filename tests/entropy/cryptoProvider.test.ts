import { afterEach, describe, expect, it, vi } from "vitest";
import { CryptoProvider } from "../../src/core/entropy/CryptoProvider";
import { CryptoUnavailableError } from "../../src/core/entropy/errors";

const provider = new CryptoProvider();
const signal = new AbortController().signal;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CryptoProvider", () => {
  it("每次生成 32 字节且非常量", async () => {
    const bytes = await provider.collect(signal);
    expect(bytes.length).toBe(32);
    expect(bytes.some((b) => b !== bytes[0])).toBe(true);
  });

  it("crypto 不可用时抛 CryptoUnavailableError", async () => {
    vi.stubGlobal("crypto", undefined);
    expect(provider.available()).toBe(false);
    await expect(provider.collect(signal)).rejects.toBeInstanceOf(CryptoUnavailableError);
  });

  it("缺 getRandomValues 时同样抛错", async () => {
    vi.stubGlobal("crypto", {});
    await expect(provider.collect(signal)).rejects.toBeInstanceOf(CryptoUnavailableError);
  });

  it("返回常量序列时抛错", async () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (array: Uint8Array) => array.fill(7),
    });
    await expect(provider.collect(signal)).rejects.toBeInstanceOf(CryptoUnavailableError);
  });
});
