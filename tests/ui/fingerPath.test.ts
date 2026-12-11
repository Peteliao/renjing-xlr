import { describe, expect, it } from "vitest";
import { chant } from "../../src/core/divination/chant";
import { fingerSteps } from "../../src/ui/fingerPath";

const lastOfRound = (steps: ReturnType<typeof fingerSteps>, round: number): number =>
  steps.filter((step) => step.round === round).at(-1)!.palace;

describe("fingerSteps", () => {
  it("每轮最后一步等于 chant 的落宫（1–36 全枚举）", () => {
    for (let a = 1; a <= 36; a++) {
      for (let b = 1; b <= 36; b++) {
        for (let c = 1; c <= 36; c++) {
          const inputs = [a, b, c] as const;
          const steps = fingerSteps(inputs);
          const palaces = chant(a, b, c);
          expect(lastOfRound(steps, 0)).toBe(palaces[0]);
          expect(lastOfRound(steps, 1)).toBe(palaces[1]);
          expect(lastOfRound(steps, 2)).toBe(palaces[2]);
        }
      }
    }
  });

  it("大数按等效余数步进，总步数有上限", () => {
    const steps = fingerSteps([34, 34, 34]);

    expect(steps).toHaveLength(9);
    expect(steps.every((step) => step.total === 3)).toBe(true);
    expect(steps.map((step) => step.palace)).toEqual([1, 2, 3, 4, 5, 0, 1, 2, 3]);
  });

  it("等效 0 步时原地落宫，仍产出一步", () => {
    const steps = fingerSteps([1, 7, 13]);

    expect(steps).toEqual([
      { round: 0, palace: 0, index: 0, total: 0 },
      { round: 1, palace: 0, index: 0, total: 0 },
      { round: 2, palace: 0, index: 0, total: 0 },
    ]);
  });

  it("步进序列连续且从大安出发", () => {
    const steps = fingerSteps([3, 5, 2]);

    expect(steps[0].palace).toBe(1);
    expect(steps.map((step) => step.palace)).toEqual([1, 2, 3, 4, 5, 0, 1]);
    expect(steps.at(-1)!.palace).toBe(chant(3, 5, 2)[2]);
  });

  it("手动报数的大数同样按余数步进", () => {
    const steps = fingerSteps([999, 998, 997]);

    // (999-1)%6=2 步，(998-1)%6=1 步，(997-1)%6=0 步（原地落宫仍计 1 步）
    expect(steps).toHaveLength(4);
    expect(steps.at(-1)!.palace).toBe(chant(999, 998, 997)[2]);
  });
});
