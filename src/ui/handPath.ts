import { fingerSteps } from "./fingerPath";

const DEFAULT_RING = 6;

/** 整套掐指的目标时长；步数多时靠压缩整圈与加快节拍控制在 2 秒左右。 */
export const HAND_TOTAL_MS = 2000;
const MIN_STEP_MS = 40;
const MAX_STEP_MS = 140;

export interface HandStep {
  /** 第几个数，0–2 */
  round: number;
  /** 本步点亮的宫位下标 0–5 / 0–8 */
  palace: number;
  /** 轮内第几步；原地落宫（等效 0 步）时为 0 */
  index: number;
  /** 本轮实际演示步数（整圈最多演示 1 圈） */
  total: number;
  /** 是否为本轮落点 */
  landing: boolean;
}

export interface HandPlan {
  steps: HandStep[];
  /** 三轮落点，取自 fingerSteps，与 record.palaces 一致 */
  landings: [number, number, number];
}

/** 落宫标记：第几个数落在哪个宫 */
export interface PalmMark {
  palace: number;
  /** 1–3 */
  order: number;
}

/** 一个数的演示步数：等效余数步，超过一圈时补演一圈。 */
export function shownSteps(n: number, ring: 6 | 9 = DEFAULT_RING): number {
  const advance = (n - 1) % ring;
  return advance + (n - 1 >= ring ? ring : 0);
}

/** 节拍：步数多则加快，单步不超过 MAX_STEP_MS，总时长落在 HAND_TOTAL_MS 附近。 */
export function stepIntervalMs(totalSteps: number): number {
  if (totalSteps <= 0) return MAX_STEP_MS;
  const ideal = Math.round(HAND_TOTAL_MS / totalSteps);
  return Math.min(MAX_STEP_MS, Math.max(MIN_STEP_MS, ideal));
}

function landingsOf(
  inputs: readonly [number, number, number],
  ring: 6 | 9,
): [number, number, number] {
  const last = new Map<number, number>();
  for (const step of fingerSteps(inputs, ring)) last.set(step.round, step.palace);
  return [last.get(0) ?? 0, last.get(1) ?? 0, last.get(2) ?? 0];
}

/**
 * 手掌动画的展示序列：每轮从上一轮落点本位起 1，顺次逐节前进。
 * 大数只演示「1 圈 + 落点余数步」，纯展示，不改变结果。
 */
export function handPlan(
  inputs: readonly [number, number, number],
  ring: 6 | 9 = DEFAULT_RING,
): HandPlan {
  const steps: HandStep[] = [];
  let pos = 0;
  inputs.forEach((n, round) => {
    const total = shownSteps(n, ring);
    if (total === 0) {
      steps.push({ round, palace: pos, index: 0, total: 0, landing: true });
      return;
    }
    for (let index = 1; index <= total; index++) {
      pos = (pos + 1) % ring;
      steps.push({ round, palace: pos, index, total, landing: index === total });
    }
  });
  return { steps, landings: landingsOf(inputs, ring) };
}
