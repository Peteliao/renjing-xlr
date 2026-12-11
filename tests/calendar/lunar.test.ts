import { describe, expect, it } from "vitest";
import { lunarOf } from "../../src/core/calendar/lunarOf";
import fixture from "../fixtures/hko-lunar-samples.json";

type Entry = [number, number, number, number, number, number, number];

const entries = fixture.entries as unknown as Entry[];

function withTimeZone(tz: string, fn: () => void): void {
  const original = process.env.TZ;
  process.env.TZ = tz;
  try {
    fn();
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
}

const at = (y: number, m: number, d: number, hour = 12, minute = 0): Date =>
  new Date(y, m - 1, d, hour, minute, 0, 0);

describe("lunarOf", () => {
  it("与香港天文台公农历对照表抽样一致", () => {
    expect(entries.length).toBeGreaterThan(1000);
    const mismatches = entries
      .map(([gy, gm, gd, ly, lm, leap, ld]) => {
        const actual = lunarOf(at(gy, gm, gd), "00:00");
        return {
          date: `${gy}-${gm}-${gd}`,
          expected: { year: ly, month: lm, isLeap: leap === 1, day: ld },
          actual,
        };
      })
      .filter(
        ({ expected, actual }) =>
          actual.year !== expected.year ||
          actual.month !== expected.month ||
          actual.isLeap !== expected.isLeap ||
          actual.day !== expected.day,
      );
    expect(mismatches).toEqual([]);
  });

  it("闰月按同名月份计算并保留 isLeap", () => {
    expect(lunarOf(at(2023, 3, 22), "00:00")).toEqual({ year: 2023, month: 2, isLeap: true, day: 1 });
    expect(lunarOf(at(2020, 5, 23), "00:00")).toEqual({ year: 2020, month: 4, isLeap: true, day: 1 });
  });

  it("00:00 口径下 23 点仍属当日", () => {
    expect(lunarOf(at(2024, 2, 9, 23, 30), "00:00")).toEqual({
      year: 2023,
      month: 12,
      isLeap: false,
      day: 30,
    });
  });

  it("23:00 口径下 23 点起算次日，22:59 仍属当日", () => {
    expect(lunarOf(at(2024, 2, 9, 23, 30), "23:00")).toEqual({ year: 2024, month: 1, isLeap: false, day: 1 });
    expect(lunarOf(at(2024, 2, 9, 22, 59), "23:00")).toEqual({
      year: 2023,
      month: 12,
      isLeap: false,
      day: 30,
    });
  });

  it("00:00 与 01:00 不跨日", () => {
    expect(lunarOf(at(2024, 2, 10, 0, 0), "23:00")).toEqual({ year: 2024, month: 1, isLeap: false, day: 1 });
    expect(lunarOf(at(2024, 2, 10, 1, 0), "23:00")).toEqual({ year: 2024, month: 1, isLeap: false, day: 1 });
  });

  it("跨年：公历 1 月仍可能属上一农历年", () => {
    expect(lunarOf(at(2025, 1, 28), "00:00")).toEqual({ year: 2024, month: 12, isLeap: false, day: 29 });
    expect(lunarOf(at(2025, 1, 29), "00:00")).toEqual({ year: 2025, month: 1, isLeap: false, day: 1 });
  });

  it("夏令时整日跳变地区仍按历法跨日（阿皮亚 2011-12-30 不存在）", () => {
    withTimeZone("Pacific/Apia", () => {
      const anchor = new Date(2011, 11, 29, 23, 30);
      expect(anchor.getDate()).toBe(29);
      // HKO：2011-12-30 为辛卯年腊月初六；若用 Date 算术跨日会落到 12-31（初七）
      expect(lunarOf(anchor, "23:00")).toEqual({ year: 2011, month: 12, isLeap: false, day: 6 });
      expect(lunarOf(new Date(2011, 11, 31, 12), "00:00")).toEqual({
        year: 2011,
        month: 12,
        isLeap: false,
        day: 7,
      });
    });
  });

  it("1900 年（HKO 对照表未覆盖）以 ICU 中国历交叉核对", () => {
    withTimeZone("UTC", () => {
      const format = new Intl.DateTimeFormat("zh-CN-u-ca-chinese", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      });
      const months: Record<string, number> = {
        正月: 1, 二月: 2, 三月: 3, 四月: 4, 五月: 5, 六月: 6,
        七月: 7, 八月: 8, 九月: 9, 十月: 10, 十一月: 11, 冬月: 11, 腊月: 12,
      };
      const samples: [number, number, number][] = [
        [1900, 1, 31],
        [1900, 2, 1],
        [1900, 6, 15],
        [1900, 12, 31],
      ];
      for (const [y, m, d] of samples) {
        const instant = new Date(Date.UTC(y, m - 1, d, 12));
        const parts = Object.fromEntries(format.formatToParts(instant).map((p) => [p.type, p.value]));
        const isLeap = parts.month.startsWith("闰");
        const month = months[isLeap ? parts.month.slice(1) : parts.month];
        expect(lunarOf(instant, "00:00")).toEqual({
          year: Number(parts.relatedYear),
          month,
          isLeap,
          day: Number(parts.day),
        });
      }
      expect(lunarOf(new Date(Date.UTC(1900, 0, 31, 12)), "00:00")).toEqual({
        year: 1900,
        month: 1,
        isLeap: false,
        day: 1,
      });
    });
  });
});
