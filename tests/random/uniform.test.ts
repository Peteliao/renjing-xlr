import { describe, expect, it } from "vitest";
import { uniform } from "../../src/core/random/uniform";

function tracked(values: number[]): { iterator: Iterator<number>; consumed: () => number } {
  let index = 0;
  const iterator: Iterator<number> = {
    next() {
      if (index >= values.length) return { done: true, value: undefined };
      return { done: false, value: values[index++] };
    },
  };
  return { iterator, consumed: () => index };
}

const allBytes = (): number[] => Array.from({ length: 256 }, (_, i) => i);

describe("uniform 确定性映射", () => {
  it("max=6：0–255 字节读取 252 次，下标 0–5 各 42 次", () => {
    const { iterator } = tracked(allBytes());
    const counts = new Array<number>(6).fill(0);
    for (let i = 0; i < 252; i++) counts[uniform(iterator, 6)] += 1;
    expect(counts).toEqual([42, 42, 42, 42, 42, 42]);
  });

  it("max=36：0–255 字节读取 252 次，下标 0–35 各 7 次", () => {
    const { iterator } = tracked(allBytes());
    const counts = new Array<number>(36).fill(0);
    for (let i = 0; i < 252; i++) counts[uniform(iterator, 36)] += 1;
    expect(counts).toEqual(new Array<number>(36).fill(7));
  });

  it("拒绝采样跳过越界字节并返回下一个字节的映射值", () => {
    const six = tracked([252, 253, 254, 255, 251]);
    expect(uniform(six.iterator, 6)).toBe(251 % 6);
    expect(six.consumed()).toBe(5);

    const thirtySix = tracked([252, 253, 254, 255, 251]);
    expect(uniform(thirtySix.iterator, 36)).toBe(251 % 36);
    expect(thirtySix.consumed()).toBe(5);
  });

  it("max=255 时字节 255 被拒绝", () => {
    const { iterator, consumed } = tracked([255, 7]);
    expect(uniform(iterator, 255)).toBe(7);
    expect(consumed()).toBe(2);
  });

  it("max=1 恒为 0，max=256 为恒等映射", () => {
    const one = tracked([123]);
    expect(uniform(one.iterator, 1)).toBe(0);
    const identity = tracked([200]);
    expect(uniform(identity.iterator, 256)).toBe(200);
  });

  it("流耗尽必须抛错", () => {
    const { iterator } = tracked([252, 253]);
    expect(() => uniform(iterator, 6)).toThrow("entropy stream exhausted");
  });

  it("非法 max 必须抛 RangeError", () => {
    const { iterator } = tracked(allBytes());
    for (const max of [0, -1, 257, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => uniform(iterator, max)).toThrow(RangeError);
    }
  });
});
