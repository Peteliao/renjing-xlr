import { describe, expect, it } from "vitest";
import { chant, chantByTime } from "../../src/core/divination/chant";
import { PALACES } from "../../src/core/divination/palaces";

describe("chant", () => {
  it("人工核验样例：正月初一子时落大安", () => {
    expect(chantByTime(1, 1, 1)).toEqual([0, 0, 0]);
    expect(PALACES[0]).toBe("大安");
  });

  it("六宫回绕", () => {
    expect(chant(6, 6, 6)).toEqual([5, 4, 3]);
    expect(chant(7, 1, 1)).toEqual([0, 0, 0]);
    expect(chant(36, 36, 36)).toEqual([5, 4, 3]);
    expect(chant(1, 6, 6)).toEqual([0, 5, 4]);
  });

  it("同输入同输出", () => {
    for (const [a, b, c] of [
      [1, 1, 1],
      [13, 27, 5],
      [999, 999, 999],
    ]) {
      expect(chant(a, b, c)).toEqual(chant(a, b, c));
    }
  });

  it("1–36 的全部三宫路径在末宫上严格等概率", () => {
    const counts = new Array<number>(6).fill(0);
    for (let a = 1; a <= 36; a++) {
      for (let b = 1; b <= 36; b++) {
        for (let c = 1; c <= 36; c++) {
          counts[chant(a, b, c)[2]] += 1;
        }
      }
    }
    expect(counts).toEqual([7776, 7776, 7776, 7776, 7776, 7776]);
  });

  it("非法输入抛 RangeError", () => {
    for (const bad of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 2]) {
      expect(() => chant(bad, 1, 1)).toThrow(RangeError);
      expect(() => chant(1, bad, 1)).toThrow(RangeError);
      expect(() => chant(1, 1, bad)).toThrow(RangeError);
    }
  });
});

describe("chantByTime", () => {
  it("边界值通过", () => {
    expect(chantByTime(12, 30, 12)).toEqual(chant(12, 30, 12));
    expect(chantByTime(1, 1, 1)).toEqual([0, 0, 0]);
  });

  it("月/日/时辰越界抛 RangeError", () => {
    expect(() => chantByTime(0, 1, 1)).toThrow(RangeError);
    expect(() => chantByTime(13, 1, 1)).toThrow(RangeError);
    expect(() => chantByTime(1, 0, 1)).toThrow(RangeError);
    expect(() => chantByTime(1, 31, 1)).toThrow(RangeError);
    expect(() => chantByTime(1, 1, 0)).toThrow(RangeError);
    expect(() => chantByTime(1, 1, 13)).toThrow(RangeError);
  });
});
