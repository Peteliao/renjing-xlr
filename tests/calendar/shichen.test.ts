import { describe, expect, it } from "vitest";
import { shichenOf } from "../../src/core/calendar/shichen";

describe("shichenOf", () => {
  it("覆盖 0–23 时全部映射", () => {
    const expected = [
      1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7,
      7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 1,
    ];
    expect(Array.from({ length: 24 }, (_, hour) => shichenOf(hour))).toEqual(expected);
  });

  it("23 点归子时", () => {
    expect(shichenOf(23)).toBe(1);
    expect(shichenOf(0)).toBe(1);
  });

  it("非法小时抛 RangeError", () => {
    for (const hour of [-1, 24, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => shichenOf(hour)).toThrow(RangeError);
    }
  });
});
