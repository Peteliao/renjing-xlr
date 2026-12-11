import type { ProviderReport, ProviderStatus, EntropyReport } from "../core/entropy/types";
import { lunarOfWallClock } from "../core/calendar/lunarOf";
import { shichenOf } from "../core/calendar/shichen";
import { chant, chantByTime, type PalaceCount } from "../core/divination/chant";
import { findRulePack, palaceCountOf } from "../core/divination/rules";
import type { DayBoundary, DivinationRecord, LunarSnapshot, RecordBase } from "../types/domain";

export const SCHEMA_VERSION = 2;
export const QUESTION_MAX_LENGTH = 200;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_RECORDS = 5000;

export class RecordValidationError extends Error {
  override readonly name = "RecordValidationError";

  constructor(readonly reason: string) {
    super(reason);
  }
}

function fail(reason: string): never {
  throw new RecordValidationError(reason);
}

function asObject(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(`${field} 必须是对象`);
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, field: string, max: number): string {
  if (typeof value !== "string") fail(`${field} 必须是字符串`);
  if (value.length === 0 || value.length > max) fail(`${field} 长度须在 1–${max} 之间`);
  // eslint-disable-next-line no-control-regex -- 目的就是拒绝控制字符
  if (/[\u0000-\u001f\u007f]/.test(value)) fail(`${field} 含控制字符`);
  return value;
}

function asInt(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) fail(`${field} 必须是安全整数`);
  if (value < min || value > max) fail(`${field} 须在 ${min}–${max} 之间`);
  return value;
}

function asTriple(value: unknown, field: string): unknown[] {
  if (!Array.isArray(value) || value.length !== 3) fail(`${field} 必须是三元数组`);
  return value;
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

function asAnchor(value: unknown): string {
  if (typeof value !== "string" || !ISO_RE.test(value) || Number.isNaN(Date.parse(value))) {
    fail("anchor 不是合法的 ISO 时间");
  }
  return value;
}

/** 宿主 Intl 是否识别该 IANA 时区；异常时区标识返回 false。 */
export function isTimeZoneRecognized(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date(0));
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

/** 记录的时间依据无法还原时的固定提示：明确说明农历交叉核验已跳过。 */
export function timezoneUnverifiedText(timezone: string): string {
  return `原时区 ${timezone} 在当前设备无法核验时间依据，已跳过农历交叉核验`;
}

const FORMATTER_CACHE_LIMIT = 256;
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timezone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timezone);
  if (cached) return cached;
  const created = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
  });
  if (formatterCache.size >= FORMATTER_CACHE_LIMIT) {
    const oldest = formatterCache.keys().next().value;
    if (oldest !== undefined) formatterCache.delete(oldest);
  }
  formatterCache.set(timezone, created);
  return created;
}

/**
 * 纯函数：把 UTC anchor 还原为记录所在时区的壁钟日期与小时（hourCycle: h23），
 * 再按 record.dayBoundary 重算农历与时辰，用于导入记录的交叉核验。
 * 宿主 Intl 不认识该时区而抛 RangeError 时返回 undefined，由调用方跳过重算。
 */
export function lunarFromAnchor(
  anchor: string,
  timezone: string,
  dayBoundary: DayBoundary,
): LunarSnapshot | undefined {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = formatterFor(timezone).formatToParts(new Date(anchor));
  } catch (error) {
    if (error instanceof RangeError) return undefined;
    throw error;
  }
  const numberPart = (type: string): number => {
    const value = parts.find((part) => part.type === type)?.value;
    return value === undefined ? Number.NaN : Number(value);
  };
  const year = numberPart("year");
  const month = numberPart("month");
  const day = numberPart("day");
  const hour = numberPart("hour");
  if (![year, month, day, hour].every(Number.isInteger) || hour < 0 || hour > 23) return undefined;
  return { ...lunarOfWallClock(year, month, day, hour, dayBoundary), shichen: shichenOf(hour) };
}

function parseEntropy(value: unknown): EntropyReport {
  const src = asObject(value, "entropy");
  if (!Array.isArray(src.providers) || src.providers.length > 16) {
    fail("entropy.providers 必须是不超过 16 项的数组");
  }
  const providers: ProviderReport[] = src.providers.map((item, index) => {
    const p = asObject(item, `entropy.providers[${index}]`);
    const status = p.status;
    if (status !== "used" && status !== "skipped" && status !== "failed") {
      fail(`entropy.providers[${index}].status 非法`);
    }
    const report: ProviderReport = {
      name: asString(p.name, `entropy.providers[${index}].name`, 64),
      status: status as ProviderStatus,
      bytes: asInt(p.bytes, `entropy.providers[${index}].bytes`, 0, 1_048_576),
    };
    if (p.reason !== undefined) {
      report.reason = asString(p.reason, `entropy.providers[${index}].reason`, 200);
    }
    return report;
  });
  if (typeof src.fallback !== "boolean") fail("entropy.fallback 必须是布尔值");
  // fallback 表示「没有非 crypto 辅助源参与」：与 providers 中 used 状态必须一致。
  const auxiliaryUsed = providers.some(
    (provider) => provider.name !== "crypto" && provider.status === "used",
  );
  if (src.fallback === auxiliaryUsed) {
    fail("entropy.fallback 与辅助源 used 状态不一致");
  }
  return { providers, fallback: src.fallback };
}

export interface RecordValidationReport {
  record?: DivinationRecord;
  reason?: string;
  /** lunarFromAnchor 返回 undefined（未知时区或格式化异常）：农历交叉核验已跳过，不能视为完全核验。 */
  timezoneUnverified: boolean;
}

function validateRecordDetailed(raw: unknown): RecordValidationReport {
  let timezoneUnverified = false;
  try {
    const src = asObject(raw, "record");
    if (src.schemaVersion !== SCHEMA_VERSION) {
      fail(`schemaVersion 必须为 ${SCHEMA_VERSION}，实际为 ${String(src.schemaVersion)}`);
    }

    const id = asString(src.id, "id", 128);
    const anchor = asAnchor(src.anchor);
    const timezone = asString(src.timezone, "timezone", 64);
    const ruleId = asString(src.ruleId, "ruleId", 64);

    const dayBoundary = src.dayBoundary;
    if (dayBoundary !== "00:00" && dayBoundary !== "23:00") {
      fail('dayBoundary 必须为 "00:00" 或 "23:00"');
    }

    const lunarSrc = asObject(src.lunar, "lunar");
    const isLeap = lunarSrc.isLeap;
    if (typeof isLeap !== "boolean") fail("lunar.isLeap 必须是布尔值");
    const lunar: LunarSnapshot = {
      year: asInt(lunarSrc.year, "lunar.year", 1900, 2200),
      month: asInt(lunarSrc.month, "lunar.month", 1, 12),
      isLeap,
      day: asInt(lunarSrc.day, "lunar.day", 1, 30),
      shichen: asInt(lunarSrc.shichen, "lunar.shichen", 1, 12),
    };

    // 时间锚点交叉核验：记录时区下还原的壁钟日期/小时 + 换日口径必须与 lunar 一致。
    // 只要 lunarFromAnchor 返回 undefined（未知时区或意外格式化结果），就明确标为未核验。
    const byAnchor = lunarFromAnchor(anchor, timezone, dayBoundary);
    if (byAnchor) {
      for (const field of ["year", "month", "isLeap", "day", "shichen"] as const) {
        if (lunar[field] !== byAnchor[field]) {
          fail(`lunar.${field} 与 anchor/timezone/dayBoundary 复算不一致`);
        }
      }
    } else {
      timezoneUnverified = true;
    }

    const mode = src.mode;
    if (mode !== "time" && mode !== "numbers") fail('mode 必须为 "time" 或 "numbers"');

    const numberSource = src.numberSource;
    if (mode === "time") {
      if (numberSource !== undefined) fail("mode 为 time 时不得带 numberSource");
    } else if (numberSource !== "entropy" && numberSource !== "manual") {
      fail('mode 为 numbers 时 numberSource 必须为 "entropy" 或 "manual"');
    }

    const rawInputs = asTriple(src.inputs, "inputs");
    let inputs: [number, number, number];
    if (mode === "time") {
      const expected = [lunar.month, lunar.day, lunar.shichen];
      for (let i = 0; i < 3; i++) {
        if (rawInputs[i] !== expected[i]) {
          fail(`mode 为 time 时 inputs[${i}] 必须等于 lunar 的月/日/时辰`);
        }
      }
      inputs = [lunar.month, lunar.day, lunar.shichen];
    } else {
      const max = numberSource === "entropy" ? 36 : 999;
      inputs = [
        asInt(rawInputs[0], "inputs[0]", 1, max),
        asInt(rawInputs[1], "inputs[1]", 1, max),
        asInt(rawInputs[2], "inputs[2]", 1, max),
      ];
    }

    // 已知规则包按其 palaceCount 复算；未知包只做 0–8 下标容错并优雅放行。
    const pack = findRulePack(ruleId);
    const palaceCount: PalaceCount = pack ? palaceCountOf(pack) : 9;
    const maxIndex = palaceCount - 1;

    const rawPalaces = asTriple(src.palaces, "palaces");
    const palaces: [number, number, number] = [
      asInt(rawPalaces[0], "palaces[0]", 0, maxIndex),
      asInt(rawPalaces[1], "palaces[1]", 0, maxIndex),
      asInt(rawPalaces[2], "palaces[2]", 0, maxIndex),
    ];
    if (pack) {
      const recomputed = chant(inputs[0], inputs[1], inputs[2], palaceCount);
      if (
        palaces[0] !== recomputed[0] ||
        palaces[1] !== recomputed[1] ||
        palaces[2] !== recomputed[2]
      ) {
        fail("palaces 与 inputs 复算结果不一致");
      }
    }

    let timePalaces: [number, number, number] | undefined;
    if (src.timePalaces !== undefined) {
      const raw = asTriple(src.timePalaces, "timePalaces");
      const candidate: [number, number, number] = [
        asInt(raw[0], "timePalaces[0]", 0, maxIndex),
        asInt(raw[1], "timePalaces[1]", 0, maxIndex),
        asInt(raw[2], "timePalaces[2]", 0, maxIndex),
      ];
      if (pack) {
        let byTime: [number, number, number];
        try {
          byTime = chantByTime(lunar.month, lunar.day, lunar.shichen, palaceCount);
        } catch {
          fail("timePalaces 无法对照：lunar 非法");
        }
        if (candidate[0] !== byTime[0] || candidate[1] !== byTime[1] || candidate[2] !== byTime[2]) {
          fail("timePalaces 与 chantByTime 复算结果不一致");
        }
      }
      timePalaces = candidate;
    }

    let entropy: EntropyReport | undefined;
    if (numberSource === "entropy") {
      if (src.entropy === undefined) fail("numberSource 为 entropy 时必须带 entropy");
      entropy = parseEntropy(src.entropy);
    } else if (src.entropy !== undefined) {
      fail("非 entropy 来源不得带 entropy");
    }

    let question: string | undefined;
    if (src.question !== undefined) {
      if (typeof src.question !== "string") fail("question 必须是字符串");
      if (src.question.length > QUESTION_MAX_LENGTH) {
        fail(`question 超过 ${QUESTION_MAX_LENGTH} 字`);
      }
      question = src.question;
    }

    const base: RecordBase = {
      schemaVersion: SCHEMA_VERSION,
      id,
      anchor,
      timezone,
      ruleId,
      dayBoundary: dayBoundary as DayBoundary,
      lunar,
      inputs,
      palaces,
      ...(src.imported === true ? { imported: true as const } : {}),
    };
    if (timePalaces) base.timePalaces = timePalaces;
    if (entropy) base.entropy = entropy;
    if (question !== undefined) base.question = question;

    const record = mode === "time"
      ? { ...base, mode: "time" as const }
      : { ...base, mode: "numbers" as const, numberSource: numberSource as "entropy" | "manual" };
    return { record, timezoneUnverified };
  } catch (error) {
    return {
      reason: error instanceof Error ? error.message : String(error),
      timezoneUnverified,
    };
  }
}

/** 写入与导入共用的校验：只按白名单字段重建对象，不合并原始 JSON。 */
export function validateRecord(raw: unknown): DivinationRecord {
  const report = validateRecordDetailed(raw);
  if (!report.record) fail(report.reason ?? "记录校验失败");
  return report.record;
}

/** 导入试算专用：保留「本设备无法核验时区」信息，不抛出异常。 */
export function inspectRecord(raw: unknown): RecordValidationReport {
  return validateRecordDetailed(raw);
}
