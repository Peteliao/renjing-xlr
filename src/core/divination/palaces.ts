export const PALACES = ["大安", "留连", "速喜", "赤口", "小吉", "空亡"] as const;

export type PalaceIndex = 0 | 1 | 2 | 3 | 4 | 5;
export type PalaceName = (typeof PALACES)[number];
