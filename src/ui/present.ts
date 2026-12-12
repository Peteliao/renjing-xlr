import type { EntropyReport, ProviderStatus } from "../core/entropy/types";
import { palaceName } from "../core/divination/palaces";
import {
  DIMENSION_KEYS,
  findRulePack,
  palaceCountOf,
  type ColorType,
  type DimensionKey,
  type Direction,
  type PalaceExtras,
} from "../core/divination/rules";
import type { DivinationRecord, LunarSnapshot } from "../types/domain";
import { lunarFromAnchor, timezoneUnverifiedText } from "../storage/recordSchema";
import { locale, t } from "./locale";

export const SHICHEN_NAMES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const;

export function shichenName(shichen: number): string {
  return t(SHICHEN_NAMES[shichen - 1] ?? "未知");
}

export function lunarText(lunar: LunarSnapshot): string {
  return t(
    `农历 ${lunar.year} 年${lunar.isLeap ? "闰" : ""}${lunar.month} 月 ${lunar.day} 日 · ${shichenName(lunar.shichen)}时`,
  );
}

export function modeLabel(record: DivinationRecord): string {
  if (record.mode === "time") return t("时间起课");
  return t(record.numberSource === "manual" ? "手动报数" : "报数起课（环境熵）");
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
          name: t(spec.name),
          element: t(spec.element),
          auspice: t(spec.auspice),
          deity: t(spec.deity),
          summary: t(spec.summary),
        }
      : { index, name: t(palaceName(index, 9)) };
  });
}

export function rulePackKnown(record: DivinationRecord): boolean {
  return findRulePack(record.ruleId) !== undefined;
}

export const DIMENSION_LABELS: Readonly<Record<DimensionKey, string>> = {
  career: "谋事",
  wealth: "财物",
  relationship: "感情",
  travel: "出行",
  wellbeing: "身心",
};

export function dimensionLabel(key: DimensionKey): string {
  return t(DIMENSION_LABELS[key]);
}

export interface SealStage {
  label: string;
  name: string;
  text: string;
}

export interface SealDimension {
  key: DimensionKey;
  label: string;
  text: string;
}

export interface SealJudgement {
  /** 主落宫 · 六神五行 · 吉凶 */
  headline: string;
  /** 三宫名（按体系取六宫或九宫名） */
  stageNames: [string, string, string];
  /** 体系标识：批封眉题据此展示九宫徽标与八卦宫位 */
  system: "six" | "nine";
  trigram?: string;
  direction: Direction;
  color: ColorType;
  /** 归宿宫的传统意象趣味附参 */
  extras: PalaceExtras;
  stages: SealStage[];
  /** 五行生克 · 动态关系 */
  relation: string;
  verdict: string;
  summary: string;
  dimensions: SealDimension[];
}

/** 未知规则包或合批缺失时返回 undefined，由界面降级为仅展示落宫名。 */
export function sealJudgement(record: DivinationRecord): SealJudgement | undefined {
  const pack = findRulePack(record.ruleId);
  if (!pack) return undefined;

  const [p1, p2, p3] = record.palaces;
  const count = palaceCountOf(pack);
  const first = pack.palaces[p1];
  const process = pack.palaces[p2];
  const main = pack.palaces[p3];
  const palaceText = (index: number): string => t(palaceName(index, count));
  if (!first || !process || !main) return undefined;

  const pair = pack.pairs.find((item) => item.from === p2 && item.to === p3);
  if (!pair) return undefined;

  return {
    headline: t(
      count === 9
        ? `${main.name} · ${main.trigram ?? main.deity}${main.element} · ${main.auspice}`
        : `${main.name} · ${main.deity}${main.element} · ${main.auspice}`,
    ),
    stageNames: [palaceText(p1), palaceText(p2), palaceText(p3)] as [string, string, string],
    system: count === 9 ? "nine" : "six",
    trigram: main.trigram ? t(main.trigram) : undefined,
    direction: t(main.direction) as Direction,
    color: t(main.color) as ColorType,
    extras: { lostItem: t(main.extras.lostItem), weather: t(main.extras.weather) },
    stages: [
      { label: t("初境"), name: t(first.name), text: t(first.stageHints.start) },
      { label: t("过程"), name: t(process.name), text: t(process.stageHints.process) },
      { label: t("归宿"), name: t(main.name), text: t(main.stageHints.outcome) },
    ],
    relation: t(`${pair.elementRelation} · ${pair.dynamicHint}`),
    verdict: t(pair.verdict),
    summary: t(main.summary),
    dimensions: DIMENSION_KEYS.map((key) => ({
      key,
      label: dimensionLabel(key),
      text: t(main.dimensions[key]),
    })),
  };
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
    new Intl.DateTimeFormat(locale.value === "zh-TW" ? "zh-TW" : "zh-CN", {
      timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);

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
  camera: "设备传感器噪声（实验）",
};

const SKIPPED_REASONS: Record<string, string> = {
  unavailable: "本机不可用，未参与",
  "insufficient bytes": "样本不足，未参与",
  "constant bytes": "样本无变化，未参与",
};

const FAILED_REASONS: Record<string, string> = {
  timeout: "本次未赶上窗口，已由基础随机数完成",
  underexposed: "镜头过暗，未通过自检",
  overexposed: "镜头过曝，未通过自检",
  unhealthy: "帧间差异不足，未通过自检",
};

/** 只显示采样状态与字节数量，不显示任何无法证明的「熵值」指标。 */
export function entropyLines(report: EntropyReport): EntropyLine[] {
  return report.providers.map((provider) => ({
    name: provider.name,
    label: t(PROVIDER_LABELS[provider.name] ?? provider.name),
    status: provider.status,
    bytes: provider.bytes,
    text: t(
      provider.status === "used"
        ? provider.name === "camera"
          ? `设备传感器噪声参与（${provider.bytes} 字节）`
          : `已参与（${provider.bytes} 字节）`
        : provider.status === "failed"
          ? (provider.reason && FAILED_REASONS[provider.reason]) || "本次未赶上窗口，已由基础随机数完成"
          : (provider.reason && SKIPPED_REASONS[provider.reason]) || "未参与",
    ),
  }));
}

/** 批封底款的一句话：记录里确有摄像头采样条目时才出现，具体原因留在采样明细里。 */
export function cameraSealNote(report: EntropyReport | undefined): string {
  const camera = report?.providers.find((provider) => provider.name === "camera");
  if (!camera) return "";
  return t(camera.status === "used" ? "设备传感器噪声参与" : "设备传感器噪声未参与");
}

export function entropySummary(report: EntropyReport): string {
  return t(report.fallback ? "本次仅由基础随机数完成" : "本次由基础随机数与环境采样共同完成");
}

export interface TimeFact {
  label: string;
  text: string;
  note?: string;
}

/** 批封明细的完整时间依据；不修改存储记录，纯展示层推导。 */
export function timeFacts(record: DivinationRecord): TimeFact[] {
  const clock = wallClock(record);
  // 未知时区与意外格式化结果都会让 lunarFromAnchor 返回 undefined，统一标注农历核验已跳过。
  const lunarRechecked = lunarFromAnchor(record.anchor, record.timezone, record.dayBoundary) !== undefined;
  const unverifiedNote = lunarRechecked ? undefined : t(timezoneUnverifiedText(record.timezone));
  const date = new Date(record.anchor);
  const utcText = Number.isNaN(date.getTime()) ? record.anchor : date.toISOString();
  const timePack = findRulePack(record.ruleId);
  const timeCount = timePack ? palaceCountOf(timePack) : 9;
  const compare = record.mode === "time"
    ? t("本次即时间起课")
    : record.timePalaces
      ? t(`${record.timePalaces.map((index) => palaceName(index, timeCount)).join(" → ")}（三数 ${record.inputs.join(" · ")}）`)
      : "—";

  return [
    {
      label: t("起课时刻（本地公历）"),
      text: clock.text,
      note: unverifiedNote,
    },
    {
      label: "UTC 精确时刻（ISO）",
      text: utcText,
    },
    {
      label: "IANA 时区",
      text: record.timezone,
      note: unverifiedNote,
    },
    {
      label: t("农历"),
      text: t(`农历 ${record.lunar.year} 年${record.lunar.isLeap ? "闰" : ""}${record.lunar.month} 月 ${record.lunar.day} 日`),
      note: record.lunar.isLeap ? t("闰月") : undefined,
    },
    {
      label: t("时辰"),
      text: `${shichenName(record.lunar.shichen)}${t("时")}（${record.lunar.shichen}）`,
    },
    { label: t("换日口径"), text: record.dayBoundary },
    { label: t("时间起课对照三数"), text: compare },
  ];
}

export type ModeFilter = "all" | "entropy" | "time" | "manual";
export type PalaceFilter = "all" | number;

/** 历史页轻量筛选：关键字匹配所问之事或宫位名；模式与最终落宫独立组合。 */
export function filterRecords(
  records: readonly DivinationRecord[],
  query: string,
  mode: ModeFilter,
  palace: PalaceFilter,
): DivinationRecord[] {
  const needle = query.trim().toLocaleLowerCase();
  return records.filter((record) => {
    if (mode !== "all") {
      const actual: ModeFilter = record.mode === "time"
        ? "time"
        : record.numberSource === "manual" ? "manual" : "entropy";
      if (actual !== mode) return false;
    }
    if (palace !== "all" && record.palaces[2] !== palace) return false;
    if (!needle) return true;
    if (record.question?.toLocaleLowerCase().includes(needle)) return true;
    return palaceViews(record).some(
      (view) =>
        view.name.toLocaleLowerCase().includes(needle) ||
        view.name.toLocaleLowerCase().includes(t(needle).toLocaleLowerCase()),
    );
  });
}

/** 整包拒绝时的提示；信封版本不匹配单独说明为「版本不支持」。 */
export function importErrorText(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return t(raw.includes("formatVersion") ? `文件版本不支持（${raw}）` : raw);
}

export interface ShareText {
  text: string;
  hasQuestion: boolean;
}

/** 分享图与文本共用的眉题：按记录所属体系取名。 */
export function shareTitle(record: DivinationRecord): string {
  const pack = findRulePack(record.ruleId);
  return t(pack && palaceCountOf(pack) === 9 ? "壬境 · 九神判笺" : "壬境 · 小六壬判笺");
}

/** 判笺分享文案：绝不拼接 record.question。 */
export function shareText(record: DivinationRecord): ShareText {
  const judgement = sealJudgement(record);
  const names = palaceViews(record).map((view) => view.name).join(" → ");
  const lines = [
    shareTitle(record),
    t(`${modeLabel(record)} · 三宫 ${names}`),
    t(`入宫三数 ${record.inputs.join(" · ")}`),
  ];
  if (judgement) {
    lines.push(
      t(`归宿 ${judgement.headline}`),
      t(`三才 ${judgement.stages.map((stage) => stage.name).join(" → ")}`),
    );
    lines.push(t(`合批 ${judgement.relation} · ${judgement.verdict}`));
  }
  lines.push(lunarText(record.lunar), t("传统文化娱乐参考，不构成医疗、投资、法律等决策依据"));
  return { text: lines.join("\n"), hasQuestion: false };
}
