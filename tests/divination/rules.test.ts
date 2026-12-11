import { describe, expect, it } from "vitest";
import { PALACES } from "../../src/core/divination/palaces";
import {
  assertRulePack,
  checkRulePack,
  COLOR_TYPES,
  DEFAULT_RULE_ID,
  DIRECTIONS,
  ELEMENT_AXES,
  expectedElementRelation,
  findRulePack,
  RULE_PACKS,
  RULE_XIAOLIU_V1,
  type Auspice,
  type ColorType,
  type Direction,
  type ElementType,
  type PairJudgement,
  type PalaceSpec,
  type RulePack,
} from "../../src/core/divination/rules";

const clone = (): RulePack => ({
  ...RULE_XIAOLIU_V1,
  palaces: RULE_XIAOLIU_V1.palaces.map((spec) => ({ ...spec })) as unknown as RulePack["palaces"],
  pairs: RULE_XIAOLIU_V1.pairs.map((pair) => ({ ...pair })),
});

const withPalace = (index: number, patch: Partial<PalaceSpec>): RulePack => {
  const pack = clone();
  const palaces = pack.palaces.map((spec, i) => (i === index ? { ...spec, ...patch } : spec));
  return { ...pack, palaces: palaces as unknown as RulePack["palaces"] };
};

const withPairs = (pairs: PairJudgement[]): RulePack => ({ ...clone(), pairs });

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

  it("36 组日加时合批完备且无重复", () => {
    expect(RULE_XIAOLIU_V1.pairs).toHaveLength(36);
    const keys = new Set(RULE_XIAOLIU_V1.pairs.map((pair) => `${pair.from}-${pair.to}`));
    expect(keys.size).toBe(36);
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
    expect(() => assertRulePack(withPalace(0, { element: "" as ElementType }))).toThrow(
      /结构校验失败/,
    );
  });
});

describe("checkRulePack 批封与五维校验", () => {
  it("三才与五维字段不得为空", () => {
    const stage = checkRulePack(
      withPalace(3, { stageHints: { start: " ", process: "过程", outcome: "归宿" } }),
    ).join(";");
    expect(stage).toContain("palaces[3].stageHints.start 为空");

    const dims = checkRulePack(
      withPalace(3, {
        dimensions: { ...RULE_XIAOLIU_V1.palaces[3].dimensions, wealth: "" },
      }),
    ).join(";");
    expect(dims).toContain("palaces[3].dimensions.wealth 为空");
  });

  it("五行与吉凶标签受限", () => {
    expect(checkRulePack(withPalace(2, { element: "风" as ElementType })).join(";")).toContain(
      "palaces[2].element",
    );
    expect(checkRulePack(withPalace(2, { auspice: "中" as Auspice })).join(";")).toContain(
      "palaces[2].auspice",
    );
  });

  it("36 组缺漏、重复与空字段都会报错", () => {
    const missingIssues = checkRulePack(withPairs(RULE_XIAOLIU_V1.pairs.slice(0, 35))).join(";");
    expect(missingIssues).toContain("恰好 36 组");
    expect(missingIssues).toContain("缺少 (5, 5) 组合");

    const duplicated = withPairs([
      ...RULE_XIAOLIU_V1.pairs.slice(0, 35),
      { ...RULE_XIAOLIU_V1.pairs[0] },
    ]);
    expect(checkRulePack(duplicated).join(";")).toContain("组合 (0-0) 重复");

    const blank = withPairs(
      RULE_XIAOLIU_V1.pairs.map((pair, index) => (index === 0 ? { ...pair, verdict: "  " } : pair)),
    );
    expect(checkRulePack(blank).join(";")).toContain("pairs[0].verdict 为空");
  });

  it("六宫方位象色与五行固定对应", () => {
    expect(DIRECTIONS).toEqual(["东", "北", "南", "西", "中"]);
    expect(COLOR_TYPES).toEqual(["青", "黑", "红", "白", "黄"]);
    expect(ELEMENT_AXES.金).toEqual({ direction: "西", color: "白" });
    expect(RULE_XIAOLIU_V1.palaces.map((palace) => `${palace.direction}${palace.color}`)).toEqual([
      "东青",
      "北黑",
      "南红",
      "西白",
      "北黑",
      "中黄",
    ]);
  });

  it("方位或象色与五行不符时逐宫报错", () => {
    const direction = checkRulePack(withPalace(0, { direction: "北" })).join(";");
    expect(direction).toContain("palaces[0].direction 应与木相配为「东」");
    expect(direction).toContain("实际为「北」");

    const color = checkRulePack(withPalace(3, { color: "青" })).join(";");
    expect(color).toContain("palaces[3].color 应与金相配为「白」");
    expect(color).toContain("实际为「青」");
  });

  it("方位与象色取值受白名单限制", () => {
    expect(checkRulePack(withPalace(2, { direction: "东南" as Direction })).join(";")).toContain(
      "palaces[2].direction 必须为东/北/南/西/中之一",
    );
    expect(checkRulePack(withPalace(2, { color: "紫" as ColorType })).join(";")).toContain(
      "palaces[2].color 必须为青/黑/红/白/黄之一",
    );
  });

  it("趣味附参缺失或字段留空都会报错", () => {
    const blank = checkRulePack(
      withPalace(1, { extras: { lostItem: " ", weather: "天气" } }),
    ).join(";");
    expect(blank).toContain("palaces[1].extras.lostItem 为空");

    const blankWeather = checkRulePack(
      withPalace(4, { extras: { lostItem: "寻物", weather: "" } }),
    ).join(";");
    expect(blankWeather).toContain("palaces[4].extras.weather 为空");

    const missing = checkRulePack(
      withPalace(5, { extras: undefined as unknown as PalaceSpec["extras"] }),
    ).join(";");
    expect(missing).toContain("palaces[5].extras 缺失");
  });

  it("五行生克按宫位自动交叉核验", () => {
    const wrong = withPairs(
      RULE_XIAOLIU_V1.pairs.map((pair, index) =>
        index === 0 ? { ...pair, elementRelation: "木生火" } : pair,
      ),
    );
    expect(checkRulePack(wrong).join(";")).toContain("五行生克应为「木木比和」");

    expect(expectedElementRelation("木", "火")).toBe("木生火");
    expect(expectedElementRelation("金", "木")).toBe("金克木");
    expect(expectedElementRelation("水", "水")).toBe("水水比和");
  });
});
