/** 六神（xiaoliu-v1 / v1.1）掌诀顺时针下标。 */
export const PALACES = ["大安", "留连", "速喜", "赤口", "小吉", "空亡"] as const;

/** 九神（jiushen-v1）推演顺序下标；掌位另按后天八卦九宫排布。 */
export const NINE_PALACES = [
  "大安",
  "留连",
  "速喜",
  "赤口",
  "小吉",
  "空亡",
  "病符",
  "桃花",
  "天德",
] as const;

export type PalaceIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type SixPalaceName = (typeof PALACES)[number];
export type NinePalaceName = (typeof NINE_PALACES)[number];
export type PalaceName = SixPalaceName | NinePalaceName;

/** 未知规则包的降级展示：仍可标出九宫任一官方宫名。 */
export const ALL_PALACE_NAMES: readonly string[] = NINE_PALACES;

export function palaceName(index: number, palaceCount: 6 | 9 = 6): string {
  const names = palaceCount === 9 ? NINE_PALACES : PALACES;
  return names[index] ?? ALL_PALACE_NAMES[index] ?? `宫${index + 1}`;
}
