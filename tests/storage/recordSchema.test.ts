import { describe, expect, it } from "vitest";
import { chant } from "../../src/core/divination/chant";
import {
  QUESTION_MAX_LENGTH,
  RecordValidationError,
  validateRecord,
} from "../../src/storage/recordSchema";
import { baseEntropyRecord, baseManualRecord, baseTimeRecord } from "../helpers/fixtures";

const mutate = (record: unknown, patch: Record<string, unknown>): unknown => ({
  ...(record as object),
  ...patch,
});

function rejects(raw: unknown, pattern: RegExp): void {
  expect(() => validateRecord(raw)).toThrow(RecordValidationError);
  expect(() => validateRecord(raw)).toThrow(pattern);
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
});
