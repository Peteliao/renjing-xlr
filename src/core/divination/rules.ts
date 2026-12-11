import { XIAOLIU_V1 } from "../../../rulepacks/xiaoliu-v1";
import { XIAOLIU_V11 } from "../../../rulepacks/xiaoliu-v1.1";
import { PALACES, type PalaceIndex } from "./palaces";

export type ElementType = "木" | "水" | "火" | "金" | "土";
export const ELEMENT_TYPES: readonly ElementType[] = ["木", "水", "火", "金", "土"];

export type Auspice = "吉" | "平" | "小吉" | "凶";
export const AUSPICES: readonly Auspice[] = ["吉", "平", "小吉", "凶"];

export type Direction = "东" | "北" | "南" | "西" | "中";
export const DIRECTIONS: readonly Direction[] = ["东", "北", "南", "西", "中"];

export type ColorType = "青" | "黑" | "红" | "白" | "黄";
export const COLOR_TYPES: readonly ColorType[] = ["青", "黑", "红", "白", "黄"];

/** 五官取象：五行对应的方位与象色，规则包录入后自动交叉核验。 */
export const ELEMENT_AXES: Readonly<
  Record<ElementType, { readonly direction: Direction; readonly color: ColorType }>
> = {
  木: { direction: "东", color: "青" },
  水: { direction: "北", color: "黑" },
  火: { direction: "南", color: "红" },
  金: { direction: "西", color: "白" },
  土: { direction: "中", color: "黄" },
};

export const DIMENSION_KEYS = ["career", "wealth", "relationship", "travel", "wellbeing"] as const;
export type DimensionKey = (typeof DIMENSION_KEYS)[number];

export interface StageHints {
  /** 初境（p1） */
  readonly start: string;
  /** 过程（p2） */
  readonly process: string;
  /** 归宿（p3） */
  readonly outcome: string;
}

/** 传统意象趣味附参，仅作内容展示，不参与推演。 */
export interface PalaceExtras {
  readonly lostItem: string;
  readonly weather: string;
}

export interface PalaceSpec {
  /** 必须等于所在下标 */
  readonly index: PalaceIndex;
  /** 必须等于 PALACES[index] */
  readonly name: string;
  readonly element: ElementType;
  readonly auspice: Auspice;
  /** 必须与 element 对应：木东、水北、火南、金西、土中 */
  readonly direction: Direction;
  /** 必须与 element 对应：木青、水黑、火红、金白、土黄 */
  readonly color: ColorType;
  readonly extras: PalaceExtras;
  /** 六神 */
  readonly deity: string;
  /** 自撰单宫总断 */
  readonly summary: string;
  readonly stageHints: StageHints;
  readonly dimensions: Readonly<Record<DimensionKey, string>>;
}

export interface PairJudgement {
  /** 过程/日宫 */
  readonly from: PalaceIndex;
  /** 归宿/时宫 */
  readonly to: PalaceIndex;
  /** 如 "水生木" / "金克木" / "水水比和" */
  readonly elementRelation: string;
  /** 如 "过程助归宿" / "归宿克过程" / "同气稳守" */
  readonly dynamicHint: string;
  /** 日加时合批正文 */
  readonly verdict: string;
}

export interface RulePack {
  readonly id: string;
  readonly leapMonth: "same-month";
  readonly verified: boolean;
  readonly palaces: readonly [PalaceSpec, PalaceSpec, PalaceSpec, PalaceSpec, PalaceSpec, PalaceSpec];
  /** 必须恰好覆盖 6×6=36 组 (from, to) */
  readonly pairs: readonly PairJudgement[];
}

const GENERATES: Readonly<Record<ElementType, ElementType>> = {
  木: "火",
  火: "土",
  土: "金",
  金: "水",
  水: "木",
};

const OVERCOMES: Readonly<Record<ElementType, ElementType>> = {
  木: "土",
  土: "水",
  水: "火",
  火: "金",
  金: "木",
};

/** 由两端五行推导唯一正确的关系短句，用于校验人工录入。 */
export function expectedElementRelation(from: ElementType, to: ElementType): string {
  if (from === to) return `${from}${to}比和`;
  if (GENERATES[from] === to) return `${from}生${to}`;
  if (GENERATES[to] === from) return `${to}生${from}`;
  if (OVERCOMES[from] === to) return `${from}克${to}`;
  return `${to}克${from}`;
}

/** v1 只读冻结，继续解析历史记录；v1.1 是默认启用的当前版本。 */
export const RULE_XIAOLIU_V1: RulePack = XIAOLIU_V1;
export const RULE_XIAOLIU_V11: RulePack = XIAOLIU_V11;

export const RULE_PACKS: readonly RulePack[] = [RULE_XIAOLIU_V1, RULE_XIAOLIU_V11];

export const DEFAULT_RULE_PACK: RulePack = RULE_XIAOLIU_V11;
export const DEFAULT_RULE_ID = DEFAULT_RULE_PACK.id;

export function findRulePack(id: string): RulePack | undefined {
  return RULE_PACKS.find((pack) => pack.id === id);
}

const STAGE_KEYS = ["start", "process", "outcome"] as const;
const PAIR_TEXT_KEYS = ["elementRelation", "dynamicHint", "verdict"] as const;
const EXTRAS_KEYS = ["lostItem", "weather"] as const;

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isElement(value: unknown): value is ElementType {
  return ELEMENT_TYPES.includes(value as ElementType);
}

function isDirection(value: unknown): value is Direction {
  return DIRECTIONS.includes(value as Direction);
}

function isColorType(value: unknown): value is ColorType {
  return COLOR_TYPES.includes(value as ColorType);
}

function checkPairs(pack: RulePack, issues: string[]): void {
  const pairs: unknown = pack?.pairs;
  if (!Array.isArray(pairs)) {
    issues.push("pairs 必须为恰好 36 组的数组");
    return;
  }
  if (pairs.length !== 36) issues.push(`pairs 必须恰好 36 组，实际为 ${pairs.length}`);

  const seen = new Set<string>();
  pairs.forEach((raw: PairJudgement | undefined, position: number) => {
    const from: unknown = raw?.from;
    const to: unknown = raw?.to;
    if (
      typeof from !== "number" ||
      typeof to !== "number" ||
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < 0 ||
      from > 5 ||
      to < 0 ||
      to > 5
    ) {
      issues.push(`pairs[${position}] 的 from/to 必须为 0–5 的整数`);
      return;
    }

    const key = `${from}-${to}`;
    if (seen.has(key)) issues.push(`pairs[${position}] 组合 (${key}) 重复`);
    seen.add(key);

    for (const field of PAIR_TEXT_KEYS) {
      if (!nonEmpty(raw?.[field])) issues.push(`pairs[${position}].${field} 为空`);
    }

    const fromSpec = pack.palaces?.[from];
    const toSpec = pack.palaces?.[to];
    if (
      fromSpec !== undefined &&
      toSpec !== undefined &&
      isElement(fromSpec.element) &&
      isElement(toSpec.element) &&
      nonEmpty(raw?.elementRelation)
    ) {
      const expected = expectedElementRelation(fromSpec.element, toSpec.element);
      if (raw.elementRelation !== expected) {
        issues.push(
          `pairs[${position}] (${key}) 五行生克应为「${expected}」，实际为「${raw.elementRelation}」`,
        );
      }
    }
  });

  for (let from = 0; from < 6; from++) {
    for (let to = 0; to < 6; to++) {
      if (!seen.has(`${from}-${to}`)) issues.push(`pairs 缺少 (${from}, ${to}) 组合`);
    }
  }
}

/** 返回结构问题列表；空数组表示通过。 */
export function checkRulePack(pack: RulePack): string[] {
  const issues: string[] = [];
  if (typeof pack?.id !== "string" || pack.id.length === 0) issues.push("id 为空");
  if (pack?.leapMonth !== "same-month") {
    issues.push(`leapMonth 必须为 "same-month"，实际为 ${String(pack?.leapMonth)}`);
  }
  if (typeof pack?.verified !== "boolean") issues.push("verified 必须为布尔值");

  const palaces: unknown = pack?.palaces;
  if (!Array.isArray(palaces) || palaces.length !== 6) {
    issues.push(`palaces 必须恰好 6 项，实际为 ${Array.isArray(palaces) ? palaces.length : "非数组"}`);
    return issues;
  }

  palaces.forEach((spec: PalaceSpec, position: number) => {
    if (spec?.index !== position) {
      issues.push(`palaces[${position}].index 应为 ${position}，实际为 ${String(spec?.index)}`);
    }
    if (spec?.name !== PALACES[position]) {
      issues.push(`palaces[${position}].name 应为 ${PALACES[position]}，实际为 ${String(spec?.name)}`);
    }
    if (!isElement(spec?.element)) {
      issues.push(`palaces[${position}].element 不是有效五行：${String(spec?.element)}`);
    }
    if (!isDirection(spec?.direction)) {
      issues.push(
        `palaces[${position}].direction 必须为东/北/南/西/中之一：${String(spec?.direction)}`,
      );
    }
    if (!isColorType(spec?.color)) {
      issues.push(`palaces[${position}].color 必须为青/黑/红/白/黄之一：${String(spec?.color)}`);
    }
    if (isElement(spec?.element)) {
      const axis = ELEMENT_AXES[spec.element];
      if (isDirection(spec?.direction) && spec.direction !== axis.direction) {
        issues.push(
          `palaces[${position}].direction 应与${spec.element}相配为「${axis.direction}」，实际为「${spec.direction}」`,
        );
      }
      if (isColorType(spec?.color) && spec.color !== axis.color) {
        issues.push(
          `palaces[${position}].color 应与${spec.element}相配为「${axis.color}」，实际为「${spec.color}」`,
        );
      }
    }
    if (!AUSPICES.includes(spec?.auspice)) {
      issues.push(`palaces[${position}].auspice 不是有效吉凶：${String(spec?.auspice)}`);
    }
    if (!nonEmpty(spec?.deity)) issues.push(`palaces[${position}].deity 为空`);
    if (!nonEmpty(spec?.summary)) issues.push(`palaces[${position}].summary 为空`);
    const extras: unknown = spec?.extras;
    if (extras === null || typeof extras !== "object" || Array.isArray(extras)) {
      issues.push(`palaces[${position}].extras 缺失`);
    } else {
      for (const key of EXTRAS_KEYS) {
        if (!nonEmpty((extras as PalaceExtras)[key])) {
          issues.push(`palaces[${position}].extras.${key} 为空`);
        }
      }
    }
    for (const key of STAGE_KEYS) {
      if (!nonEmpty(spec?.stageHints?.[key])) issues.push(`palaces[${position}].stageHints.${key} 为空`);
    }
    for (const key of DIMENSION_KEYS) {
      if (!nonEmpty(spec?.dimensions?.[key])) issues.push(`palaces[${position}].dimensions.${key} 为空`);
    }
  });

  checkPairs(pack, issues);
  return issues;
}

export function assertRulePack(pack: RulePack): void {
  const issues = checkRulePack(pack);
  if (issues.length > 0) {
    throw new Error(`规则包 ${String(pack?.id)} 结构校验失败：${issues.join("；")}`);
  }
}
