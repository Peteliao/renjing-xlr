import type { RulePack } from "../src/core/divination/rules";

/**
 * 五行、吉凶、六神为常见引用口径，释义为自撰；均待产品方签字核验。
 * 核验前保持 RULE_XIAOLIU_V1.verified === false，生产构建会被 scripts/check-rulepack 拦截。
 */
export const XIAOLIU_V1_PALACES: RulePack["palaces"] = [
  { index: 0, name: "大安", element: "木", auspice: "大吉", deity: "青龙", summary: "安定平稳之象，宜静不宜动。" },
  { index: 1, name: "留连", element: "水", auspice: "小凶", deity: "玄武", summary: "迟滞反复之象，事多拖延。" },
  { index: 2, name: "速喜", element: "火", auspice: "大吉", deity: "朱雀", summary: "迅速喜悦之象，宜速行。" },
  { index: 3, name: "赤口", element: "金", auspice: "大凶", deity: "白虎", summary: "口舌是非之象，慎言慎行。" },
  { index: 4, name: "小吉", element: "木", auspice: "小吉", deity: "六合", summary: "和合小吉之象，合作顺遂。" },
  { index: 5, name: "空亡", element: "土", auspice: "大凶", deity: "勾陈", summary: "落空无成之象，谋事宜缓。" },
];
