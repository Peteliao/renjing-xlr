export interface FingerStep {
  /** 第几个数，0–2 */
  round: number;
  /** 本步点亮的宫位下标 0–5 / 0–8 */
  palace: number;
  /** 轮内第几步；原地落宫（等效 0 步）时为 0 */
  index: number;
  /** 该数的等效步数 (n-1) % ring */
  total: number;
}

/**
 * 掐指动画的步进序列：从大安出发，每个数前进 (n-1) 步。
 * 大数按等效余数步进，避免播太久；纯展示，不改变结果。
 */
export function fingerSteps(
  inputs: readonly [number, number, number],
  ring: 6 | 9 = 6,
): FingerStep[] {
  const steps: FingerStep[] = [];
  let pos = 0;
  inputs.forEach((n, round) => {
    const total = (n - 1) % ring;
    if (total === 0) {
      steps.push({ round, palace: pos, index: 0, total: 0 });
      return;
    }
    for (let index = 1; index <= total; index++) {
      pos = (pos + 1) % ring;
      steps.push({ round, palace: pos, index, total });
    }
  });
  return steps;
}
