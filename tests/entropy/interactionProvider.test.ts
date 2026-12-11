import { describe, expect, it } from "vitest";
import { EntropyManager } from "../../src/core/entropy/EntropyManager";
import { InteractionProvider, SAMPLE_BYTES } from "../../src/core/entropy/InteractionProvider";
import { FakeProvider, varied } from "../helpers/fixtures";

const signal = new AbortController().signal;

const sample = (t: number, x: number, y: number) => ({ t, x, y });

/** 可注入时钟的 provider + 一个可派发指针事件的模拟交互区 */
function harness() {
  let now = 1000;
  const provider = new InteractionProvider(() => now);
  const listeners = new Map<string, (event: Event) => void>();
  const target = {
    addEventListener: (type: string, handler: (event: Event) => void) => {
      listeners.set(type, handler);
    },
    removeEventListener: (type: string) => {
      listeners.delete(type);
    },
  } as unknown as HTMLElement;
  const dispatch = (
    type: (typeof POINTER_TYPES)[number],
    patch: { x?: number; y?: number; pointerId?: number } = {},
  ): void => {
    const event = {
      type,
      clientX: patch.x ?? 10,
      clientY: patch.y ?? 20,
      pointerId: patch.pointerId ?? 1,
    } as unknown as Event;
    listeners.get(type)?.(event);
  };
  const detach = provider.attach(target);
  return {
    provider,
    dispatch,
    setNow: (ms: number) => {
      now = ms;
    },
    detach,
  };
}

const POINTER_TYPES = ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const;

/** 解码第 i 个样本的微秒级 dt 与量化坐标 */
const decode = (bytes: Uint8Array, i: number): { dtUs: number; x: number; y: number } => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    dtUs: view.getUint32(i * SAMPLE_BYTES, true),
    x: view.getUint16(i * SAMPLE_BYTES + 4, true),
    y: view.getUint16(i * SAMPLE_BYTES + 6, true),
  };
};

describe("InteractionProvider", () => {
  it("纯键盘起课（0 指针事件）返回空字节，由上层记为 skipped", async () => {
    expect((await new InteractionProvider().collect(signal)).length).toBe(0);
  });

  it("采集后立即清空缓冲，严禁跨次复用", async () => {
    const provider = new InteractionProvider();
    for (let i = 0; i < 6; i++) provider.record(sample(i * 13.7, 10 + i, 20 - i));

    const first = await provider.collect(signal);
    expect(first.length).toBe(6 * SAMPLE_BYTES);
    expect(first.some((b) => b !== first[0])).toBe(true);
    expect((await provider.collect(signal)).length).toBe(0);
  });

  it("有界环形缓冲只保留最近 64 条", async () => {
    const provider = new InteractionProvider();
    for (let i = 0; i < 100; i++) provider.record(sample(i * 5, i, 100 - i));
    expect((await provider.collect(signal)).length).toBe(64 * SAMPLE_BYTES);
  });

  it("attach 只监听指针事件，detach 后不再记录", async () => {
    const { provider, dispatch, detach } = harness();

    dispatch("pointermove", { x: 12.5, y: 40 });
    expect((await provider.collect(signal)).length).toBe(SAMPLE_BYTES);
    expect((await provider.collect(signal)).length).toBe(0);

    detach();
    dispatch("pointermove", { x: 30, y: 50 });
    expect((await provider.collect(signal)).length).toBe(0);
  });

  it("attach 注册的正是四类指针事件监听", async () => {
    const listeners = new Map<string, (event: Event) => void>();
    const target = {
      addEventListener: (type: string, handler: (event: Event) => void) => {
        listeners.set(type, handler);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    } as unknown as HTMLElement;
    new InteractionProvider().attach(target);
    expect([...listeners.keys()].sort()).toEqual([...POINTER_TYPES].sort());
  });

  it("静止按压 600ms：pointerup 未发生即采集，仍产出 ≥16 字节非全等样本且微秒时长入码", async () => {
    const { provider, dispatch, setNow } = harness();
    setNow(1000);
    dispatch("pointerdown", { x: 10, y: 20 });
    setNow(1600); // 按住 600ms 保持不动，期间没有任何 pointermove

    const bytes = await provider.collect(signal);
    expect(bytes.length).toBeGreaterThanOrEqual(16);
    expect(bytes.some((b) => b !== bytes[0])).toBe(true);

    const first = decode(bytes, 0);
    const second = decode(bytes, 1);
    expect(first.dtUs).toBe(0);
    expect(second.dtUs).toBe(600_000); // 微秒级累计按压时长
    expect(second.x).toBe(first.x);
    expect(second.y).toBe(first.y);
  });

  it("静止按压经 EntropyManager 记为 used，纯键盘起课仍记为 skipped", async () => {
    const { provider, dispatch, setNow } = harness();
    setNow(1000);
    dispatch("pointerdown", { x: 10, y: 20 });
    setNow(1600);

    const manager = new EntropyManager({
      crypto: new FakeProvider("crypto", async () => varied(32)),
      auxiliary: [provider],
    });
    const pressed = await manager.collect({ signal });
    expect(pressed.report.providers[1]).toMatchObject({
      name: "interaction",
      status: "used",
      bytes: 2 * SAMPLE_BYTES,
    });
    expect(pressed.report.fallback).toBe(false);

    const keyboard = new EntropyManager({
      crypto: new FakeProvider("crypto", async () => varied(32)),
      auxiliary: [new InteractionProvider()],
    });
    const plain = await keyboard.collect({ signal });
    expect(plain.report.providers[1]).toMatchObject({ status: "skipped", bytes: 0 });
    expect(plain.report.fallback).toBe(true);
  });

  it("静止按压跨两次采集：每次都基于真实累计时长补采样", async () => {
    const { provider, dispatch, setNow } = harness();
    setNow(1000);
    dispatch("pointerdown", { x: 10, y: 20 });

    setNow(1300);
    const first = await provider.collect(signal);
    expect(decode(first, 1).dtUs).toBe(300_000);

    setNow(1600);
    const second = await provider.collect(signal);
    expect(second.length).toBe(2 * SAMPLE_BYTES);
    expect(second.some((b) => b !== second[0])).toBe(true);
    // 每次补采样都从 pointerdown 起点重算：此刻累计按压时长已是 600ms
    expect(decode(second, 1).dtUs).toBe(600_000);
  });

  it("轻微划动：坐标与耗时都随事件入码", async () => {
    const { provider, dispatch, setNow } = harness();
    setNow(1000);
    dispatch("pointerdown", { x: 10, y: 20 });
    setNow(1004);
    dispatch("pointermove", { x: 12, y: 21 });
    setNow(1012);
    dispatch("pointerup", { x: 13, y: 22 });

    const bytes = await provider.collect(signal);
    expect(bytes.length).toBe(3 * SAMPLE_BYTES);
    const last = decode(bytes, 2);
    expect(last.dtUs).toBe(8000);
    expect(last.x).toBe(13 * 4);
    expect(last.y).toBe(22 * 4);
    expect(bytes.some((b) => b !== bytes[0])).toBe(true);
  });

  it("快速点击（同刻按下抬起）：全等样本由上层按 constant 记为 skipped，门槛不降低", async () => {
    const { provider, dispatch, setNow } = harness();
    setNow(1000);
    dispatch("pointerdown", { x: 30, y: 40 });
    dispatch("pointerup", { x: 30, y: 40 }); // dt = 0µs，坐标相同

    const bytes = await provider.collect(signal);
    expect(bytes.length).toBe(2 * SAMPLE_BYTES);
    // 全等样本编码为全零字节，上层按 constant 记 skipped，不降低 16 字节门槛
    expect(bytes.every((b) => b === 0)).toBe(true);
  });

  it("同刻同坐标的常量事件经 EntropyManager 记为 skipped", async () => {
    const { provider, dispatch } = harness();
    dispatch("pointerdown", { x: 30, y: 40 });
    dispatch("pointerup", { x: 30, y: 40 });

    const manager = new EntropyManager({
      crypto: new FakeProvider("crypto", async () => varied(32)),
      auxiliary: [provider],
    });
    const result = await manager.collect({ signal });
    expect(result.report.providers[1]).toMatchObject({
      name: "interaction",
      status: "skipped",
      bytes: 2 * SAMPLE_BYTES,
      reason: "constant bytes",
    });
    expect(result.report.fallback).toBe(true);
  });

  it("按住取消（pointercancel）：事件样本保留，且不再补写进行中按压", async () => {
    const { provider, dispatch, setNow } = harness();
    setNow(1000);
    dispatch("pointerdown", { x: 10, y: 20 });
    setNow(1100);
    dispatch("pointercancel", { x: 10, y: 20 });

    const bytes = await provider.collect(signal);
    expect(bytes.length).toBe(2 * SAMPLE_BYTES); // 只有按下与取消两个真实事件
    expect(decode(bytes, 1).dtUs).toBe(100_000);

    // 按压已终结，再次采集为空
    expect((await provider.collect(signal)).length).toBe(0);
  });

  it("pointerup 后采集不再补写进行中按压", async () => {
    const { provider, dispatch, setNow } = harness();
    setNow(1000);
    dispatch("pointerdown", { x: 5, y: 6 });
    setNow(1300);
    dispatch("pointerup", { x: 5, y: 6 });

    const bytes = await provider.collect(signal);
    expect(bytes.length).toBe(2 * SAMPLE_BYTES);
  });

  it("多点触控：每个进行中按压各自补采样", async () => {
    const { provider, dispatch, setNow } = harness();
    setNow(1000);
    dispatch("pointerdown", { pointerId: 1, x: 10, y: 20 });
    dispatch("pointerdown", { pointerId: 2, x: 50, y: 60 });
    setNow(1400);

    const bytes = await provider.collect(signal);
    expect(bytes.length).toBe(4 * SAMPLE_BYTES);
    // 已入缓冲的 pointerdown 样本不重复补写，各自在后面追加一条当前时刻样本
    expect(decode(bytes, 0).x).toBe(10 * 4);
    expect(decode(bytes, 1).x).toBe(50 * 4);
    expect(decode(bytes, 2).x).toBe(10 * 4);
    expect(decode(bytes, 3).x).toBe(50 * 4);
    expect(decode(bytes, 2).dtUs).toBe(400_000);
    expect(decode(bytes, 3).dtUs).toBe(0);
  });
});
