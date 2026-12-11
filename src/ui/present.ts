import type { EntropyReport, ProviderStatus } from "../core/entropy/types";
import { PALACES } from "../core/divination/palaces";
import { findRulePack } from "../core/divination/rules";
import type { DivinationRecord, LunarSnapshot } from "../types/domain";

export const SHICHEN_NAMES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const;

export function shichenName(shichen: number): string {
  return SHICHEN_NAMES[shichen - 1] ?? "未知";
}

export function lunarText(lunar: LunarSnapshot): string {
  return `农历 ${lunar.year} 年${lunar.isLeap ? "闰" : ""}${lunar.month} 月 ${lunar.day} 日 · ${shichenName(lunar.shichen)}时`;
}

export function modeLabel(record: DivinationRecord): string {
  if (record.mode === "time") return "时间起课";
  return record.numberSource === "manual" ? "手动报数" : "报数起课（环境熵）";
}

export interface PalaceView {
  index: number;
  name: string;
  element?: string;
  auspice?: string;
  deity?: string;
  summary?: string;
}

/** 未知 ruleId 降级展示：只给落宫名，不给释义。 */
export function palaceViews(record: DivinationRecord): PalaceView[] {
  const pack = findRulePack(record.ruleId);
  return record.palaces.map((index) => {
    const spec = pack?.palaces[index];
    return spec
      ? {
          index,
          name: spec.name,
          element: spec.element,
          auspice: spec.auspice,
          deity: spec.deity,
          summary: spec.summary,
        }
      : { index, name: PALACES[index] };
  });
}

export function rulePackKnown(record: DivinationRecord): boolean {
  return findRulePack(record.ruleId) !== undefined;
}

export interface WallClock {
  text: string;
  /** 时区标识非法或时间无法解析，已回退为 UTC 显示 */
  degraded: boolean;
}

/** 按起课当时所在时区还原壁钟时刻；时区非法时回退 UTC 并标注。 */
export function wallClock(record: { anchor: string; timezone: string }): WallClock {
  const date = new Date(record.anchor);
  if (Number.isNaN(date.getTime())) return { text: record.anchor, degraded: true };

  const format = (timeZone: string): string =>
    new Intl.DateTimeFormat("zh-CN", { timeZone, dateStyle: "medium", timeStyle: "short" }).format(date);

  try {
    return { text: format(record.timezone), degraded: false };
  } catch {
    return { text: format("UTC"), degraded: true };
  }
}

export interface EntropyLine {
  name: string;
  label: string;
  status: ProviderStatus;
  bytes: number;
  text: string;
}

const PROVIDER_LABELS: Record<string, string> = {
  crypto: "基础随机数（CSPRNG）",
  interaction: "交互时序",
  performance: "性能时序",
};

const SKIPPED_REASONS: Record<string, string> = {
  unavailable: "本机不可用，未参与",
  "insufficient bytes": "样本不足，未参与",
  "constant bytes": "样本无变化，未参与",
};

/** 只显示采样状态与字节数量，不显示任何无法证明的「熵值」指标。 */
export function entropyLines(report: EntropyReport): EntropyLine[] {
  return report.providers.map((provider) => ({
    name: provider.name,
    label: PROVIDER_LABELS[provider.name] ?? provider.name,
    status: provider.status,
    bytes: provider.bytes,
    text:
      provider.status === "used"
        ? `已参与（${provider.bytes} 字节）`
        : provider.status === "failed"
          ? "本次未赶上窗口，已由基础随机数完成"
          : (provider.reason && SKIPPED_REASONS[provider.reason]) || "未参与",
  }));
}

export function entropySummary(report: EntropyReport): string {
  return report.fallback ? "本次仅由基础随机数完成" : "本次由基础随机数与环境采样共同完成";
}

/** 整包拒绝时的提示；信封版本不匹配单独说明为「版本不支持」。 */
export function importErrorText(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw.includes("formatVersion") ? `文件版本不支持（${raw}）` : raw;
}
