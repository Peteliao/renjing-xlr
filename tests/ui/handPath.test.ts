import { describe, expect, it } from "vitest";
import { chant } from "../../src/core/divination/chant";
import { fingerSteps } from "../../src/ui/fingerPath";
import { HAND_TOTAL_MS, handPlan, shownSteps, stepIntervalMs } from "../../src/ui/handPath";

const landingsOfFinger = (inputs: readonly [number, number, number]): number[] => {
  const out: number[] = [];
  for (const step of fingerSteps(inputs)) out[step.round] = step.palace;
  return out;
};

const landingsOfPlan = (inputs: readonly [number, number, number]): number[] => {
  const plan = handPlan(inputs);
  return [0, 1, 2].map(
    (round) => plan.steps.filter((step) => step.round === round).at(-1)!.palace,
  );
};

describe("handPlan", () => {
  it("三轮落点等于 chant（1–36 全枚举）", () => {
    const mismatches: unknown[] = [];
    for (let a = 1; a <= 36; a++) {
      for (let b = 1; b <= 36; b++) {
        for (let c = 1; c <= 36; c++) {
          const [p1, p2, p3] = chant(a, b, c);
          const { landings } = handPlan([a, b, c]);
          if (landings[0] !== p1 || landings[1] !== p2 || landings[2] !== p3) {
            mismatches.push([a, b, c, landings, [p1, p2, p3]]);
          }
        }
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("展示序列的每轮落点与 fingerSteps 一致", () => {
    for (const inputs of [
      [1, 1, 1],
      [7, 7, 7],
      [36, 36, 36],
      [999, 998, 997],
      [5, 17, 29],
      [13, 12, 33],
    ] as const) {
      expect(landingsOfPlan(inputs)).toEqual(landingsOfFinger(inputs));
    }
  });

  it("大数只演示 1 圈 + 余数步，单轮不超过 11 步", () => {
    for (let n = 1; n <= 999; n++) {
      expect(shownSteps(n)).toBe(((n - 1) % 6) + ((n - 1) >= 6 ? 6 : 0));
      expect(shownSteps(n)).toBeLessThanOrEqual(11);
    }
    const plan = handPlan([999, 999, 999]);
    expect(plan.steps.length).toBeLessThanOrEqual(33);
    expect(plan.steps.filter((step) => step.round === 0)).toHaveLength(8);
  });

  it("等效 0 步时原地落宫，仍产出一帧", () => {
    const plan = handPlan([1, 1, 1]);

    expect(plan.steps).toHaveLength(3);
    expect(plan.steps.every((step) => step.index === 0 && step.landing)).toBe(true);
    expect(plan.landings).toEqual([0, 0, 0]);
  });

  it("整圈落回本位", () => {
    const plan = handPlan([7, 1, 1]);
    const first = plan.steps.filter((step) => step.round === 0);

    expect(first).toHaveLength(6);
    expect(first.at(-1)).toMatchObject({ palace: 0, index: 6, total: 6, landing: true });
  });

  it("步进始终顺时针连续", () => {
    const plan = handPlan([5, 9, 30]);

    for (let index = 1; index < plan.steps.length; index++) {
      const prev = plan.steps[index - 1];
      const step = plan.steps[index];
      if (step.index === 0) continue;
      expect(step.palace).toBe((prev.palace + 1) % 6);
    }
  });

  it("整套节拍控制在 2 秒左右", () => {
    for (const inputs of [
      [1, 1, 1],
      [5, 9, 30],
      [36, 36, 36],
      [999, 999, 999],
    ] as const) {
      const total = handPlan(inputs).steps.length;
      const interval = stepIntervalMs(total);
      expect(interval).toBeGreaterThanOrEqual(40);
      expect(interval).toBeLessThanOrEqual(140);
      expect(total * interval).toBeLessThanOrEqual(HAND_TOTAL_MS + 200);
    }
  });
});
