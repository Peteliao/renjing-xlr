import { JIUSHEN_V1 } from "../../../rulepacks/jiushen-v1";
import { XIAOLIU_V1 } from "../../../rulepacks/xiaoliu-v1";
import { XIAOLIU_V11 } from "../../../rulepacks/xiaoliu-v1.1";
import { NINE_PALACES, PALACES, type PalaceIndex } from "./palaces";
import type { PalaceCount } from "./chant";

export type ElementType = "木" | "水" | "火" | "金" | "土";
export const ELEMENT_TYPES: readonly ElementType[] = ["木", "水", "火", "金", "土"];

export type Auspice = "吉" | "平" | "小吉" | "凶";
export const AUSPICES: readonly Auspice[] = ["吉", "平", "小吉", "凶"];

export type Direction =
  | "东"
  | "北"
  | "南"
  | "西"
  | "中"
  | "东南"
  | "西南"
  | "东北"
  | "西北";
export const DIRECTIONS: readonly Direction[] = ["东", "北", "南", "西", "中"];
export const NINE_DIRECTIONS: readonly Direction[] = [
  "东",
  "南",
  "西",
  "北",
  "中",
  "东南",
  "西南",
  "东北",
  "西北",
];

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

/** 九神后天八卦洛书盘：八卦 → 宫位五行、方位与象色的唯一对应。 */
export const TRIGRAM_AXES: Readonly<
  Record<string, { readonly element: ElementType; readonly direction: Direction; readonly color: ColorType }>
> = {
  震: { element: "木", direction: "东", color: "青" },
  巽: { element: "木", direction: "东南", color: "青" },
  离: { element: "火", direction: "南", color: "红" },
  兑: { element: "金", direction: "西", color: "白" },
  坎: { element: "水", direction: "北", color: "黑" },
  中: { element: "土", direction: "中", color: "黄" },
  坤: { element: "土", direction: "西南", color: "黄" },
  艮: { element: "土", direction: "东北", color: "黄" },
  乾: { element: "金", direction: "西北", color: "白" },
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
  /** 六宫等于 PALACES[index]；九宫等于 NINE_PALACES[index] */
  readonly name: string;
  readonly element: ElementType;
  readonly auspice: Auspice;
  /** 六宫与 element 对应；九宫与 trigram 对应 */
  readonly direction: Direction;
  /** 与 element 对应：木青、水黑、火红、金白、土黄 */
  readonly color: ColorType;
  readonly extras: PalaceExtras;
  /** 六神为传统六神名；九神为八卦宫名（如「乾」「震」） */
  readonly deity: string;
  /** 九神必填：八卦宫位，用于方位/五行交叉核验 */
  readonly trigram?: string;
  /** 手掌 SVG 指节坐标 ID */
  readonly slot?: string;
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
  /** 旧六宫包省略此字段，按 "six" 处理 */
  readonly system?: "six" | "nine";
  /** 旧六宫包省略此字段，按 6 处理 */
  readonly palaceCount?: PalaceCount;
  readonly palaces: readonly PalaceSpec[];
  /** 必须恰好覆盖 palaceCount × palaceCount 组 (from, to) */
  readonly pairs: readonly PairJudgement[];
}

export function palaceCountOf(pack: RulePack): PalaceCount {
  if (pack?.palaceCount === 9 || pack?.system === "nine") return 9;
  return 6;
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

/** 九神合批的动态关系由两端五行推导，规则包只录入正文，不手写关系标签。 */
export function expectedDynamicHint(from: ElementType, to: ElementType): string {
  if (from === to) return "同气比和";
  if (GENERATES[from] === to) return "过程生归宿";
  if (GENERATES[to] === from) return "归宿生过程";
  if (OVERCOMES[from] === to) return "过程制归宿";
  return "归宿制过程";
}

/** v1 只读冻结，继续解析历史记录；v1.1 是默认启用的当前版本。 */
export const RULE_XIAOLIU_V1: RulePack = XIAOLIU_V1;
export const RULE_XIAOLIU_V11: RulePack = XIAOLIU_V11;
/** 九神包已由项目所有者审阅放行，与两个六神包一同受生产发布闸门约束。 */
export const RULE_JIUSHEN_V1: RulePack = JIUSHEN_V1;

/** 历史基线：RULE_PACKS 只包含原有两个六神包，默认发布闸门不受新体系影响。 */
export const RULE_PACKS: readonly RulePack[] = [RULE_XIAOLIU_V1, RULE_XIAOLIU_V11];
/** 运行时可解析的全部规则包：三个内置体系全覆盖，用于起课、导入复算与发布闸门。 */
export const ALL_RULE_PACKS: readonly RulePack[] = [...RULE_PACKS, RULE_JIUSHEN_V1];

export const DEFAULT_RULE_PACK: RulePack = RULE_XIAOLIU_V11;
export const DEFAULT_RULE_ID = DEFAULT_RULE_PACK.id;

export function findRulePack(id: string): RulePack | undefined {
  return ALL_RULE_PACKS.find((pack) => pack.id === id);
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

function isDirection(value: unknown, nine = false): value is Direction {
  return (nine ? NINE_DIRECTIONS : DIRECTIONS).includes(value as Direction);
}

function isColorType(value: unknown): value is ColorType {
  return COLOR_TYPES.includes(value as ColorType);
}

function checkPairs(pack: RulePack, count: 6 | 9, issues: string[]): void {
  const expectedCount = count * count;
  const pairs: unknown = pack?.pairs;
  if (!Array.isArray(pairs)) {
    issues.push(`pairs 必须为恰好 ${expectedCount} 组的数组`);
    return;
  }
  if (pairs.length !== expectedCount) {
    issues.push(`pairs 必须恰好 ${expectedCount} 组，实际为 ${pairs.length}`);
  }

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
      from > count - 1 ||
      to < 0 ||
      to > count - 1
    ) {
      issues.push(`pairs[${position}] 的 from/to 必须为 0–${count - 1} 的整数`);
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
      if (pack.system === "nine" && nonEmpty(raw?.dynamicHint)) {
        const hint = expectedDynamicHint(fromSpec.element, toSpec.element);
        if (raw.dynamicHint !== hint) {
          issues.push(
            `pairs[${position}] (${key}) 动态关系应为「${hint}」，实际为「${raw.dynamicHint}」`,
          );
        }
      }
    }
  });

  for (let from = 0; from < count; from++) {
    for (let to = 0; to < count; to++) {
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

  const count = palaceCountOf(pack);
  const names = count === 9 ? NINE_PALACES : PALACES;
  const palaces: unknown = pack?.palaces;
  if (!Array.isArray(palaces) || palaces.length !== count) {
    issues.push(`palaces 必须恰好 ${count} 项，实际为 ${Array.isArray(palaces) ? palaces.length : "非数组"}`);
    return issues;
  }

  palaces.forEach((spec: PalaceSpec, position: number) => {
    if (spec?.index !== position) {
      issues.push(`palaces[${position}].index 应为 ${position}，实际为 ${String(spec?.index)}`);
    }
    if (spec?.name !== names[position]) {
      issues.push(`palaces[${position}].name 应为 ${names[position]}，实际为 ${String(spec?.name)}`);
    }
    if (!isElement(spec?.element)) {
      issues.push(`palaces[${position}].element 不是有效五行：${String(spec?.element)}`);
    }
    if (!isDirection(spec?.direction, count === 9)) {
      issues.push(
        `palaces[${position}].direction 必须为${
          count === 9 ? NINE_DIRECTIONS.join("/") : DIRECTIONS.join("/")
        }之一：${String(spec?.direction)}`,
      );
    }
    if (!isColorType(spec?.color)) {
      issues.push(`palaces[${position}].color 必须为青/黑/红/白/黄之一：${String(spec?.color)}`);
    }
    if (count === 9) {
      if (!nonEmpty(spec?.trigram) || !TRIGRAM_AXES[spec.trigram]) {
        issues.push(`palaces[${position}].trigram 必须为震/巽/离/兑/坎/中/坤/艮/乾之一`);
      } else {
        const axis = TRIGRAM_AXES[spec.trigram];
        if (spec.element !== axis.element) {
          issues.push(
            `palaces[${position}].element 应与${spec.trigram}相配为「${axis.element}」，实际为「${spec.element}」`,
          );
        }
        if (spec.direction !== axis.direction) {
          issues.push(
            `palaces[${position}].direction 应与${spec.trigram}相配为「${axis.direction}」，实际为「${spec.direction}」`,
          );
        }
        if (spec.color !== axis.color) {
          issues.push(
            `palaces[${position}].color 应与${spec.trigram}相配为「${axis.color}」，实际为「${spec.color}」`,
          );
        }
      }
      if (!nonEmpty(spec?.slot)) issues.push(`palaces[${position}].slot 为空`);
    } else if (isElement(spec?.element)) {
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

  checkPairs(pack, count, issues);
  return issues;
}

export function assertRulePack(pack: RulePack): void {
  const issues = checkRulePack(pack);
  if (issues.length > 0) {
    throw new Error(`规则包 ${String(pack?.id)} 结构校验失败：${issues.join("；")}`);
  }
}
