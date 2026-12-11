import type { RulePack } from "../src/core/divination/rules";

/**
 * 口径：五行取《玉匣记》主流；吉凶取温和中性表述，留连定「平」而非「小凶」；
 * 小吉五行取「水」（近现代少数资料作「木」）。六神取通行配对。
 * 释义全部自撰，未抄录任何既有资料。五行/吉凶/六神与释义文案均待产品方终审签字。
 * 核验前保持 RULE_XIAOLIU_V1.verified === false，生产构建会被 scripts/check-rulepack.mjs 拦截。
 */
export const XIAOLIU_V1_PALACES: RulePack["palaces"] = [
  { index: 0, name: "大安", element: "木", auspice: "吉", deity: "青龙", summary: "局势平稳，宜按部就班，不宜轻动。" },
  { index: 1, name: "留连", element: "水", auspice: "平", deity: "玄武", summary: "事情拖延反复，短期内难有定论。" },
  { index: 2, name: "速喜", element: "火", auspice: "吉", deity: "朱雀", summary: "进展较快，近期可望见到好消息。" },
  { index: 3, name: "赤口", element: "金", auspice: "凶", deity: "白虎", summary: "易起口舌争执，沟通宜谨慎。" },
  { index: 4, name: "小吉", element: "水", auspice: "小吉", deity: "六合", summary: "小有顺遂，协商与合作多能达成。" },
  { index: 5, name: "空亡", element: "土", auspice: "凶", deity: "勾陈", summary: "所谋落空，暂缓推进更为稳妥。" },
];
