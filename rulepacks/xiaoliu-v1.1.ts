import type { PairJudgement, RulePack } from "../src/core/divination/rules";
import { XIAOLIU_V1 } from "./xiaoliu-v1";

/**
 * xiaoliu-v1 是不可变的历史兼容包；本包为当前默认启用版本。
 * 口径：五行取通行口径之一，吉凶取温和中性表述；小吉属水、留连定平沿用 v1 基线。
 * 相对 v1 的变更：dynamicHint 统一为「过程生/制归宿」「归宿生/制过程」「同气比和」；
 * 少数偏指令式的财物/健康句子改为「传统上多作……之象」的客观叙述。
 * elementRelation 与 dynamicHint 均由两端五行自动推导，构建期与 checkRulePack 双向校验。
 * verified: true 表示项目所有者已审阅本次措辞与口径调整（见 docs/rulepack-xiaoliu-v1.1.md）。
 */
type Element = "木" | "水" | "火" | "金" | "土";

const GENERATES: Readonly<Record<Element, Element>> = {
  木: "火",
  火: "土",
  土: "金",
  金: "水",
  水: "木",
};

const OVERCOMES: Readonly<Record<Element, Element>> = {
  木: "土",
  土: "水",
  水: "火",
  火: "金",
  金: "木",
};

const FIXED_HINTS = new Set([
  "过程生归宿",
  "归宿生过程",
  "过程制归宿",
  "归宿制过程",
  "同气比和",
]);

function relationOf(from: Element, to: Element): { relation: string; hint: string } {
  if (from === to) return { relation: `${from}${to}比和`, hint: "同气比和" };
  if (GENERATES[from] === to) return { relation: `${from}生${to}`, hint: "过程生归宿" };
  if (GENERATES[to] === from) return { relation: `${to}生${from}`, hint: "归宿生过程" };
  if (OVERCOMES[from] === to) return { relation: `${from}克${to}`, hint: "过程制归宿" };
  return { relation: `${to}克${from}`, hint: "归宿制过程" };
}

/** 只改语气、不改象义：财物与健康条目改为客观叙述，不给出行动指令。 */
const VERDICT_OVERRIDES: Readonly<Record<string, string>> = {
  "0-2": "长期蓄力后迎来明朗窗口，传统上多作借扎实底气趁势收束之象。",
  "0-5": "安稳局势收尾渐显虚耗，传统上多作隐忧需盘点收拢之象。",
  "1-2": "迟疑过后忽见转机，传统上多作破局阻力尚存、消息来时宜果断落实之象。",
  "1-5": "久拖不决之事到头来难落空杯，传统上多作止损抽身、另辟他路之象。",
  "2-3": "好事当头却因言辞太快、锋芒太露引来非议，传统上多作喜讯适度内敛之象。",
  "2-5": "表面热闹声势大，传统上多作精力流入空处、承诺兑现有待核实之象。",
  "3-3": "全程火药味较重，传统上多作针锋相对两败俱伤、紧要交涉以延期或书面为宜之象。",
  "4-5": "过程客气热络，传统上多作客观条件不足难落实、口头利好宜审慎看待之象。",
  "5-3": "原本落空的预期容易诱发迁怒，传统上多作认清现实、止损收口之象。",
  "5-5": "局势信号极虚、变量层出，传统上多作先歇整再重新定向之象。",
};

const DIMENSION_OVERRIDES: Readonly<Record<number, Partial<RulePack["palaces"][number]["dimensions"]>>> = {
  0: {
    wealth: "财务状况传统上多作平稳之象，稳健储备与日常收支盘点较为相宜；重大扩张多被视为宜缓。",
    wellbeing: "状态传统上多作安定之象，规律作息为常；若有旧疾或不适，传统上多作按部就班调养之象，仍以医嘱为准。",
  },
  3: {
    wealth: "传统上多作因误解、违约细节或冲动消费而有损耗之象；高风险与人情借贷多被视为宜暂缓。",
    wellbeing: "传统上多作烦躁、咽喉不适或小磕碰之象；操作锋利器具与出行动作多被视为宜放缓，有恙仍以就医为准。",
  },
  5: {
    wealth: "传统上多作大额决定与预付投入易生变之象；隐性漏洞与遗失亦在常见提示中，本金与凭据多被视为宜守紧看清。",
    wellbeing: "传统上多作精力透支、失眠或情绪低落之象；向亲友倾诉或寻求专业医生帮助，多被视为稳妥应对。",
  },
};

const palaces = XIAOLIU_V1.palaces.map((spec) => ({
  ...spec,
  dimensions: { ...spec.dimensions, ...DIMENSION_OVERRIDES[spec.index] },
})) as unknown as RulePack["palaces"];

const pairs: PairJudgement[] = XIAOLIU_V1.pairs.map((pair) => {
  const from = XIAOLIU_V1.palaces[pair.from];
  const to = XIAOLIU_V1.palaces[pair.to];
  if (!from || !to) throw new Error(`xiaoliu-v1.1: 宫位 ${pair.from}/${pair.to} 越界`);
  const derived = relationOf(from.element as Element, to.element as Element);
  if (pair.elementRelation !== derived.relation) {
    throw new Error(
      `xiaoliu-v1.1: (${pair.from},${pair.to}) 五行关系「${pair.elementRelation}」与推导「${derived.relation}」不一致`,
    );
  }
  return {
    ...pair,
    elementRelation: derived.relation,
    dynamicHint: derived.hint,
    verdict: VERDICT_OVERRIDES[`${pair.from}-${pair.to}`] ?? pair.verdict,
  };
});

if (pairs.length !== 36 || pairs.some((pair) => !FIXED_HINTS.has(pair.dynamicHint))) {
  throw new Error("xiaoliu-v1.1: 36 组 dynamicHint 必须全部使用固定措辞");
}

export const XIAOLIU_V11: RulePack = {
  id: "xiaoliu-v1.1",
  leapMonth: "same-month",
  verified: true,
  palaces,
  pairs,
};
