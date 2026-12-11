import { describe, expect, it } from "vitest";
import { PALACES } from "../../src/core/divination/palaces";
import {
  assertRulePack,
  checkRulePack,
  DEFAULT_RULE_ID,
  findRulePack,
  RULE_PACKS,
  RULE_XIAOLIU_V1,
  type PalaceSpec,
  type RulePack,
} from "../../src/core/divination/rules";

const clone = (): RulePack => ({
  ...RULE_XIAOLIU_V1,
  palaces: RULE_XIAOLIU_V1.palaces.map((spec) => ({ ...spec })) as unknown as RulePack["palaces"],
});

const withPalace = (index: number, patch: Partial<PalaceSpec>): RulePack => {
  const pack = clone();
  const palaces = pack.palaces.map((spec, i) => (i === index ? { ...spec, ...patch } : spec));
  return { ...pack, palaces: palaces as unknown as RulePack["palaces"] };
};

describe("规则包", () => {
  it("默认规则包结构校验通过但尚未核验", () => {
    expect(checkRulePack(RULE_XIAOLIU_V1)).toEqual([]);
    expect(RULE_XIAOLIU_V1.verified).toBe(false);
    expect(DEFAULT_RULE_ID).toBe("xiaoliu-v1");
    expect(RULE_PACKS.map((pack) => pack.id)).toContain(DEFAULT_RULE_ID);
  });

  it("六宫名称与下标固定", () => {
    expect(RULE_XIAOLIU_V1.palaces.map((spec) => spec.name)).toEqual([...PALACES]);
    expect(RULE_XIAOLIU_V1.palaces.map((spec) => spec.index)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("findRulePack 按 id 查找，未知 id 返回 undefined", () => {
    expect(findRulePack("xiaoliu-v1")).toBe(RULE_XIAOLIU_V1);
    expect(findRulePack("unknown-pack")).toBeUndefined();
  });
});

describe("checkRulePack 结构校验", () => {
  it("恰好六项", () => {
    const five = { ...clone(), palaces: RULE_XIAOLIU_V1.palaces.slice(0, 5) };
    expect(checkRulePack(five as unknown as RulePack).join(";")).toContain("恰好 6 项");
    expect(checkRulePack({ ...clone(), palaces: "nope" } as unknown as RulePack).join(";")).toContain(
      "恰好 6 项",
    );
  });

  it("index 必须与位置一致", () => {
    expect(checkRulePack(withPalace(2, { index: 3 })).join(";")).toContain("palaces[2].index");
  });

  it("name 必须等于 PALACES[index]", () => {
    expect(checkRulePack(withPalace(1, { name: "大安" })).join(";")).toContain("palaces[1].name");
  });

  it("四个元数据字段不得为空", () => {
    for (const key of ["element", "auspice", "deity", "summary"] as const) {
      const issues = checkRulePack(withPalace(4, { [key]: "  " }));
      expect(issues.join(";")).toContain(`palaces[4].${key}`);
      const blank = checkRulePack(withPalace(4, { [key]: "" }));
      expect(blank.join(";")).toContain(`palaces[4].${key}`);
    }
  });

  it("id / leapMonth / verified 也要合法", () => {
    expect(checkRulePack({ ...clone(), id: "" }).join(";")).toContain("id 为空");
    expect(
      checkRulePack({ ...clone(), leapMonth: "skip" } as unknown as RulePack).join(";")).toContain(
      "leapMonth",
    );
    expect(
      checkRulePack({ ...clone(), verified: "yes" } as unknown as RulePack).join(";")).toContain(
      "verified",
    );
  });

  it("assertRulePack 对非法规则包抛错", () => {
    expect(() => assertRulePack(RULE_XIAOLIU_V1)).not.toThrow();
    expect(() => assertRulePack(withPalace(0, { element: "" }))).toThrow(/结构校验失败/);
  });
});
