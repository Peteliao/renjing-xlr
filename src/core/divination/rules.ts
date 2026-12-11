import { XIAOLIU_V1_PALACES } from "../../../rulepacks/xiaoliu-v1";
import { PALACES, type PalaceIndex } from "./palaces";

export interface PalaceSpec {
  readonly index: PalaceIndex;
  /** 必须等于 PALACES[index] */
  readonly name: string;
  /** 五行 */
  readonly element: string;
  /** 吉凶标签 */
  readonly auspice: string;
  /** 六神 */
  readonly deity: string;
  /** 自撰释义 */
  readonly summary: string;
}

export interface RulePack {
  readonly id: string;
  readonly leapMonth: "same-month";
  readonly verified: boolean;
  readonly palaces: readonly [PalaceSpec, PalaceSpec, PalaceSpec, PalaceSpec, PalaceSpec, PalaceSpec];
}

export const RULE_XIAOLIU_V1: RulePack = {
  id: "xiaoliu-v1",
  leapMonth: "same-month",
  verified: false,
  palaces: XIAOLIU_V1_PALACES,
};

export const RULE_PACKS: readonly RulePack[] = [RULE_XIAOLIU_V1];

export const DEFAULT_RULE_ID = RULE_XIAOLIU_V1.id;

export function findRulePack(id: string): RulePack | undefined {
  return RULE_PACKS.find((pack) => pack.id === id);
}

const METADATA_KEYS = ["element", "auspice", "deity", "summary"] as const;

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
    for (const key of METADATA_KEYS) {
      const value: unknown = spec?.[key];
      if (typeof value !== "string" || value.trim().length === 0) {
        issues.push(`palaces[${position}].${key} 为空`);
      }
    }
  });

  return issues;
}

export function assertRulePack(pack: RulePack): void {
  const issues = checkRulePack(pack);
  if (issues.length > 0) {
    throw new Error(`规则包 ${String(pack?.id)} 结构校验失败：${issues.join("；")}`);
  }
}
