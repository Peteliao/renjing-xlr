import { describe, expect, it } from "vitest";
import { InteractionProvider } from "../../src/core/entropy/InteractionProvider";

const signal = new AbortController().signal;

const sample = (t: number, x: number, y: number, pressure = 0.5) => ({ t, x, y, pressure });

describe("InteractionProvider", () => {
  it("无交互时返回空字节，由上层记为 skipped", async () => {
    expect((await new InteractionProvider().collect(signal)).length).toBe(0);
  });

  it("采集后立即清空缓冲，严禁跨次复用", async () => {
    const provider = new InteractionProvider();
    for (let i = 0; i < 6; i++) provider.record(sample(i * 13.7, 10 + i, 20 - i));

    const first = await provider.collect(signal);
    expect(first.length).toBe(24);
    expect(first.some((b) => b !== first[0])).toBe(true);
    expect((await provider.collect(signal)).length).toBe(0);
  });

  it("有界环形缓冲只保留最近 64 条", async () => {
    const provider = new InteractionProvider();
    for (let i = 0; i < 100; i++) provider.record(sample(i * 5, i, 100 - i));
    expect((await provider.collect(signal)).length).toBe(64 * 4);
  });

  it("attach 只监听指针事件，detach 后不再记录", async () => {
    const listeners = new Map<string, (event: Event) => void>();
    const target = {
      addEventListener: (type: string, handler: (event: Event) => void) => {
        listeners.set(type, handler);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    } as unknown as HTMLElement;

    const provider = new InteractionProvider();
    const detach = provider.attach(target);
    expect([...listeners.keys()].sort()).toEqual([
      "pointercancel",
      "pointerdown",
      "pointermove",
      "pointerup",
    ]);

    for (let i = 0; i < 5; i++) {
      listeners.get("pointermove")?.({
        clientX: 12.5 + i,
        clientY: 40 - i,
        pressure: 0.25,
      } as unknown as Event);
    }
    expect((await provider.collect(signal)).length).toBe(20);

    detach();
    expect(listeners.size).toBe(0);
  });
});
