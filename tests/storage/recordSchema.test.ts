import { describe, expect, it, vi } from "vitest";
import { chant, chantByTime } from "../../src/core/divination/chant";
import {
  inspectRecord,
  isTimeZoneRecognized,
  lunarFromAnchor,
  QUESTION_MAX_LENGTH,
  RecordValidationError,
  timezoneUnverifiedText,
  validateRecord,
} from "../../src/storage/recordSchema";
import type { DayBoundary, DivinationRecord } from "../../src/types/domain";
import { baseEntropyRecord, baseManualRecord, baseTimeRecord } from "../helpers/fixtures";

const mutate = (record: unknown, patch: Record<string, unknown>): unknown => ({
  ...(record as object),
  ...patch,
});

function rejects(raw: unknown, pattern: RegExp): void {
  expect(() => validateRecord(raw)).toThrow(RecordValidationError);
  expect(() => validateRecord(raw)).toThrow(pattern);
}

/** 用纯函数自建自洽的时间起课记录，保证被拒原因确实是交叉核验而非旧规则。 */
function timeRecordAt(anchor: string, timezone: string, dayBoundary: DayBoundary): DivinationRecord {
  const lunar = lunarFromAnchor(anchor, timezone, dayBoundary)!;
  return {
    ...baseTimeRecord,
    anchor,
    timezone,
    dayBoundary,
    lunar,
    inputs: [lunar.month, lunar.day, lunar.shichen],
    palaces: chantByTime(lunar.month, lunar.day, lunar.shichen),
  };
}

describe("validateRecord", () => {
  it("三类合法记录通过，并重建为不共享引用的新对象", () => {
    for (const record of [baseTimeRecord, baseManualRecord, baseEntropyRecord]) {
      const out = validateRecord(record);
      expect(out).toEqual(record);
      expect(out).not.toBe(record);
      expect(out.lunar).not.toBe(record.lunar);
      expect(out.inputs).not.toBe(record.inputs);
    }
  });

  it("只按白名单字段重建，丢弃多余字段且不污染原型", () => {
    const raw = JSON.parse(
      JSON.stringify(baseTimeRecord).replace(/\}$/, ',"__proto__":{"polluted":true},"extra":"dropped"}'),
    );
    const out = validateRecord(raw);
    expect(out).toEqual(baseTimeRecord);
    expect((out as unknown as Record<string, unknown>).extra).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("schemaVersion 必须为 2", () => {
    rejects(mutate(baseTimeRecord, { schemaVersion: 1 }), /schemaVersion/);
    rejects(mutate(baseTimeRecord, { schemaVersion: 3 }), /schemaVersion/);
  });

  it("anchor 必须是合法 ISO 时间", () => {
    for (const anchor of ["2024-02-10", "2024-02-10 03:00:00", "2024-13-45T00:00:00Z", 12345, null]) {
      rejects(mutate(baseTimeRecord, { anchor }), /anchor/);
    }
  });

  it("字符串字段的类型、长度与控制字符受检", () => {
    rejects(mutate(baseTimeRecord, { id: "" }), /id/);
    rejects(mutate(baseTimeRecord, { id: "x".repeat(129) }), /id/);
    rejects(mutate(baseTimeRecord, { id: "bad\u0000id" }), /id/);
    rejects(mutate(baseTimeRecord, { timezone: 42 }), /timezone/);
    rejects(mutate(baseTimeRecord, { ruleId: "" }), /ruleId/);
  });

  it("dayBoundary 只接受两种口径", () => {
    rejects(mutate(baseTimeRecord, { dayBoundary: "01:00" }), /dayBoundary/);
  });

  it("lunar 字段越界或类型错误即拒绝", () => {
    const lunar = baseTimeRecord.lunar;
    rejects(mutate(baseTimeRecord, { lunar: { ...lunar, month: 13 } }), /lunar\.month/);
    rejects(mutate(baseTimeRecord, { lunar: { ...lunar, day: 31 } }), /lunar\.day/);
    rejects(mutate(baseTimeRecord, { lunar: { ...lunar, shichen: 13 } }), /lunar\.shichen/);
    rejects(mutate(baseTimeRecord, { lunar: { ...lunar, year: 1800 } }), /lunar\.year/);
    rejects(mutate(baseTimeRecord, { lunar: { ...lunar, isLeap: "no" } }), /lunar\.isLeap/);
  });

  it("mode 与 numberSource 的分支约束", () => {
    rejects(mutate(baseTimeRecord, { mode: "manual" }), /mode/);
    rejects(mutate(baseTimeRecord, { numberSource: "manual" }), /numberSource/);
    rejects(mutate(baseManualRecord, { numberSource: undefined }), /numberSource/);
    rejects(mutate(baseManualRecord, { numberSource: "auto" }), /numberSource/);
  });

  it("inputs 按来源限界", () => {
    rejects(mutate(baseTimeRecord, { inputs: [1, 2, 1] }), /inputs\[1\]/);
    rejects(
      mutate(baseEntropyRecord, { inputs: [1, 37, 6], palaces: chant(1, 37, 6) }),
      /inputs\[1\]/,
    );
    rejects(mutate(baseManualRecord, { inputs: [0, 13, 29] }), /inputs\[0\]/);
    rejects(
      mutate(baseManualRecord, { inputs: [7, 13, 1000], palaces: chant(7, 13, 1000) }),
      /inputs\[2\]/,
    );
  });

  it("palaces 须在 0–5 且与 inputs 复算一致", () => {
    rejects(mutate(baseTimeRecord, { palaces: [0, 0, 1] }), /复算/);
    rejects(mutate(baseTimeRecord, { palaces: [0, 0, 6] }), /palaces\[2\]/);
    rejects(mutate(baseTimeRecord, { palaces: [0, 0] }), /palaces/);
  });

  it("timePalaces 须在 0–5 且与 chantByTime 复算一致", () => {
    expect(validateRecord(baseManualRecord).timePalaces).toEqual([0, 0, 0]);
    rejects(mutate(baseManualRecord, { timePalaces: [1, 0, 0] }), /timePalaces/);
    rejects(mutate(baseManualRecord, { timePalaces: [0, 0, 6] }), /timePalaces\[2\]/);
  });

  it("entropy 与 numberSource 的搭配", () => {
    const withoutEntropy: Record<string, unknown> = { ...baseEntropyRecord };
    delete withoutEntropy.entropy;
    rejects(withoutEntropy, /entropy/);
    rejects(mutate(baseManualRecord, { entropy: baseEntropyRecord.entropy }), /entropy/);
    rejects(mutate(baseTimeRecord, { entropy: baseEntropyRecord.entropy }), /entropy/);
  });

  it("entropy 报告结构受检", () => {
    rejects(
      mutate(baseEntropyRecord, { entropy: { providers: [], fallback: "no" } }),
      /fallback/,
    );
    rejects(
      mutate(baseEntropyRecord, {
        entropy: { providers: [{ name: "x", status: "ok", bytes: 1 }], fallback: true },
      }),
      /status/,
    );
    rejects(
      mutate(baseEntropyRecord, {
        entropy: { providers: [{ name: "x", status: "used", bytes: -1 }], fallback: true },
      }),
      /bytes/,
    );
    rejects(
      mutate(baseEntropyRecord, {
        entropy: {
          providers: new Array(17).fill({ name: "x", status: "used", bytes: 1 }),
          fallback: true,
        },
      }),
      /providers/,
    );
  });

  it("question 限长且必须是字符串", () => {
    expect(validateRecord(mutate(baseTimeRecord, { question: "问" })).question).toBe("问");
    rejects(mutate(baseTimeRecord, { question: "问".repeat(QUESTION_MAX_LENGTH + 1) }), /question/);
    rejects(mutate(baseTimeRecord, { question: 42 }), /question/);
  });

  it("未知 ruleId 可导入", () => {
    expect(validateRecord(mutate(baseTimeRecord, { ruleId: "unknown-pack" })).ruleId).toBe(
      "unknown-pack",
    );
  });

  it("非对象输入被拒绝", () => {
    for (const raw of [null, [], "x", 42, undefined]) {
      expect(() => validateRecord(raw)).toThrow(RecordValidationError);
    }
  });

  it("anchor ↔ lunar 交叉核验：篡改农历字段即便 inputs/palaces 自洽也被拒绝", () => {
    const valid = timeRecordAt("2024-02-09T16:00:00.000Z", "Asia/Taipei", "00:00");
    expect(valid.lunar).toMatchObject({ year: 2024, month: 1, day: 1, shichen: 1 });
    expect(validateRecord(valid)).toEqual(valid);

    for (const patch of [
      { day: 2 },
      { month: 2 },
      { shichen: 2 },
      { year: 2023 },
      { isLeap: true },
    ]) {
      const lunar = { ...valid.lunar, ...patch };
      const tampered = {
        ...valid,
        lunar,
        inputs: [lunar.month, lunar.day, lunar.shichen],
        palaces: chantByTime(lunar.month, lunar.day, lunar.shichen),
      };
      rejects(tampered, /复算不一致/);
    }
  });

  it("dayBoundary 与 anchor 不匹配时拒绝，23:00 换日边界自洽记录通过", () => {
    const anchor = "2024-02-09T15:30:00.000Z"; // 台北壁钟 2024-02-09 23:30
    const at2300 = timeRecordAt(anchor, "Asia/Taipei", "23:00");
    expect(at2300.lunar).toMatchObject({ year: 2024, month: 1, day: 1, shichen: 1 });
    expect(validateRecord(at2300)).toEqual(at2300);
    rejects({ ...at2300, dayBoundary: "00:00" }, /复算不一致/);

    const at0000 = timeRecordAt(anchor, "Asia/Taipei", "00:00");
    expect(at0000.lunar).toMatchObject({ year: 2023, month: 12, day: 30, shichen: 1 });
    rejects({ ...at0000, dayBoundary: "23:00" }, /复算不一致/);
  });

  it("跨夏令时与跨时区记录按壁钟日期小时合法通过", () => {
    // 纽约春令时跳过 02:00，07:00Z 的壁钟是 03:00 EDT → 寅时（shichen 3）
    const dstAnchor = "2024-03-10T07:00:00.000Z";
    expect(lunarFromAnchor(dstAnchor, "America/New_York", "00:00")?.shichen).toBe(3);
    const dst = timeRecordAt(dstAnchor, "America/New_York", "00:00");
    expect(validateRecord(dst)).toEqual(dst);

    // 尼泊尔 +05:45，18:15Z 的壁钟恰为次日 00:00 → 子时（shichen 1）
    const nepalAnchor = "2024-02-09T18:15:00.000Z";
    expect(lunarFromAnchor(nepalAnchor, "Asia/Kathmandu", "00:00")?.shichen).toBe(1);
    const nepal = timeRecordAt(nepalAnchor, "Asia/Kathmandu", "00:00");
    expect(validateRecord(nepal)).toEqual(nepal);
  });

  it("未知时区跳过重算，但 timePalaces 仍须与 record.lunar 一致", () => {
    expect(lunarFromAnchor(baseTimeRecord.anchor, "Not/AZone", "00:00")).toBeUndefined();
    const manual = { ...baseManualRecord, timezone: "Not/AZone" };
    expect(validateRecord(manual).timePalaces).toEqual([0, 0, 0]);
    rejects({ ...manual, timePalaces: [1, 0, 0] }, /timePalaces/);
  });

  it("未知时区在报告中标为未核验，合法记录仍可通过", () => {
    expect(isTimeZoneRecognized("Asia/Taipei")).toBe(true);
    expect(isTimeZoneRecognized("Not/AZone")).toBe(false);

    const manual = { ...baseManualRecord, timezone: "Not/AZone" };
    const report = inspectRecord(manual);
    expect(report.record).toEqual(manual);
    expect(report.timezoneUnverified).toBe(true);
    expect(timezoneUnverifiedText("Not/AZone")).toContain("Not/AZone");

    const known = inspectRecord(baseManualRecord);
    expect(known.timezoneUnverified).toBe(false);
    const rejected = inspectRecord({ ...manual, timePalaces: [1, 0, 0] });
    expect(rejected.record).toBeUndefined();
    expect(rejected.timezoneUnverified).toBe(true);
  });

  it("意外格式化结果同样标为未核验，不依赖时区是否被 Intl 识别", () => {
    const spy = vi
      .spyOn(Intl.DateTimeFormat.prototype, "formatToParts")
      .mockReturnValue([] as unknown as Intl.DateTimeFormatPart[]);
    try {
      const manual = { ...baseManualRecord, timezone: "Etc/UTC" };
      const report = inspectRecord(manual);
      expect(report.record).toEqual(manual);
      expect(report.timezoneUnverified).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it("全起课模式与异常状态记录 JSON 往返仍通过校验", () => {
    const at2300 = timeRecordAt("2024-02-09T15:30:00.000Z", "Asia/Taipei", "23:00");
    const records: DivinationRecord[] = [
      baseTimeRecord,
      baseManualRecord,
      baseEntropyRecord,
      { ...baseManualRecord, timezone: "Not/AZone", question: "导入", imported: true },
      { ...at2300, ruleId: "xiaoliu-v1", imported: true },
    ];
    for (const record of records) {
      expect(validateRecord(JSON.parse(JSON.stringify(record)))).toEqual(record);
    }
  });

  it("fallback 必须与非 crypto 辅助源 used 状态一致", () => {
    const providers = baseEntropyRecord.entropy?.providers ?? [];
    const withAuxUsed = [...providers, { name: "interaction", status: "used" as const, bytes: 20 }];
    rejects(
      mutate(baseEntropyRecord, { entropy: { providers: withAuxUsed, fallback: true } }),
      /fallback/,
    );
    rejects(
      mutate(baseEntropyRecord, { entropy: { providers: providers.slice(0, 1), fallback: false } }),
      /fallback/,
    );
    const valid = validateRecord(
      mutate(baseEntropyRecord, { entropy: { providers: withAuxUsed, fallback: false } }),
    );
    expect(valid.entropy?.fallback).toBe(false);
  });
});
