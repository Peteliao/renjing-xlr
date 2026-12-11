import { describe, expect, it } from "vitest";
import { PerformanceProvider } from "../../src/core/entropy/PerformanceProvider";

describe("PerformanceProvider", () => {
  it("约 50ms 内完成并返回非常量字节", async () => {
    const provider = new PerformanceProvider();
    expect(provider.available()).toBe(true);

    const started = performance.now();
    const bytes = await provider.collect(new AbortController().signal);
    const elapsed = performance.now() - started;

    expect(bytes.length).toBe(48);
    expect(bytes.some((b) => b !== bytes[0])).toBe(true);
    expect(elapsed).toBeLessThan(500);
  });

  it("信号中止后抛 AbortError", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(new PerformanceProvider().collect(controller.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});
