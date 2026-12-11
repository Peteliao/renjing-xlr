import { describe, expect, it } from "vitest";
import { chant, chantByTime } from "../../src/core/divination/chant";
import {
  ALL_RULE_PACKS,
  checkRulePack,
  expectedDynamicHint,
  findRulePack,
  palaceCountOf,
  RULE_JIUSHEN_V1,
  RULE_PACKS,
} from "../../src/core/divination/rules";
import { validateRecord } from "../../src/storage/recordSchema";
import type { DivinationRecord } from "../../src/types/domain";
import { filterRecords, palaceViews, sealJudgement, shareText } from "../../src/ui/present";
import { handPlan } from "../../src/ui/handPath";
import { baseManualRecord, baseTimeRecord } from "../helpers/fixtures";

const cloneJiu = (): typeof RULE_JIUSHEN_V1 =>
  JSON.parse(JSON.stringify(RULE_JIUSHEN_V1)) as typeof RULE_JIUSHEN_V1;

const jiuTimeRecord: DivinationRecord = {
  ...baseTimeRecord,
  id: "44444444-4444-4444-8444-444444444444",
  ruleId: "jiushen-v1",
  palaces: chantByTime(1, 1, 1, 9),
};

const jiuManualRecord: DivinationRecord = {
  ...baseManualRecord,
  id: "55555555-5555-4555-8555-555555555555",
  ruleId: "jiushen-v1",
  palaces: chant(7, 13, 29, 9),
  timePalaces: chantByTime(1, 1, 1, 9),
};

describe("九神 chant", () => {
  it("按 mod 9 接力，回绕与默认值互不干扰", () => {
    expect(chant(1, 1, 1)).toEqual([0, 0, 0]);
    expect(chant(9, 1, 1, 9)).toEqual([8, 8, 8]);
    expect(chant(10, 2, 2, 9)).toEqual([0, 1, 2]);
    expect(chant(36, 36, 36, 9)).toEqual([8, 7, 6]);
    expect(chantByTime(1, 1, 1, 9)).toEqual([0, 0, 0]);
  });

  it("1–36 的三数空间在九宫末宫上严格等概率", () => {
    const counts = new Array<number>(9).fill(0);
    for (let a = 1; a <= 36; a++) {
      for (let b = 1; b <= 36; b++) {
        for (let c = 1; c <= 36; c++) counts[chant(a, b, c, 9)[2]] += 1;
      }
    }
    expect(counts).toEqual(new Array<number>(9).fill(5184));
  });

  it("九宫动画落点与九宫 chant 一致", () => {
    for (const inputs of [
      [1, 1, 1],
      [9, 1, 1],
      [7, 13, 29],
      [36, 36, 36],
    ] as const) {
      expect(handPlan(inputs, 9).landings).toEqual(chant(inputs[0], inputs[1], inputs[2], 9));
    }
  });
});

describe("jiushen-v1 规则包", () => {
  it("结构校验通过，81 组完整且已核验放行", () => {
    expect(checkRulePack(RULE_JIUSHEN_V1)).toEqual([]);
    expect(RULE_JIUSHEN_V1.verified).toBe(true);
    expect(RULE_JIUSHEN_V1.system).toBe("nine");
    expect(palaceCountOf(RULE_JIUSHEN_V1)).toBe(9);
    expect(RULE_JIUSHEN_V1.palaces).toHaveLength(9);
    expect(RULE_JIUSHEN_V1.pairs).toHaveLength(81);
    const keys = new Set(RULE_JIUSHEN_V1.pairs.map((pair) => `${pair.from}-${pair.to}`));
    expect(keys.size).toBe(81);
    expect(findRulePack("jiushen-v1")).toBe(RULE_JIUSHEN_V1);
    expect(RULE_PACKS.map((pack) => pack.id)).toEqual(["xiaoliu-v1", "xiaoliu-v1.1"]);
    expect(ALL_RULE_PACKS.map((pack) => pack.id)).toEqual([
      "xiaoliu-v1",
      "xiaoliu-v1.1",
      "jiushen-v1",
    ]);
  });

  it("九宫八卦、方位、象色与五行交叉校验会拦截错录", () => {
    const wrongAxis = cloneJiu();
    (wrongAxis.palaces[1] as { direction: string }).direction = "东";
    expect(checkRulePack(wrongAxis).join(";")).toContain("palaces[1].direction 应与巽相配");

    const wrongTrigram = cloneJiu();
    (wrongTrigram.palaces[0] as { trigram: string }).trigram = "坤";
    expect(checkRulePack(wrongTrigram).join(";")).toContain("palaces[0].element 应与坤相配");

    const missingSlot = cloneJiu();
    (missingSlot.palaces[8] as { slot?: string }).slot = "";
    expect(checkRulePack(missingSlot).join(";")).toContain("palaces[8].slot 为空");

    const wrongPair = cloneJiu();
    (wrongPair.pairs[0] as { elementRelation: string }).elementRelation = "木生火";
    expect(checkRulePack(wrongPair).join(";")).toContain("五行生克应为「木木比和」");

    const wrongHint = cloneJiu();
    (wrongHint.pairs[3] as { dynamicHint: string }).dynamicHint = "过程生归宿";
    expect(checkRulePack(wrongHint).join(";")).toContain("动态关系应为「归宿制过程」");
    expect(expectedDynamicHint("木", "金")).toBe("归宿制过程");
  });

  it("留连在九神属巽木，与六神包属水互不影响", () => {
    const six = findRulePack("xiaoliu-v1.1")!;
    const nine = findRulePack("jiushen-v1")!;
    expect(six.palaces[1]).toMatchObject({ element: "水", direction: "北" });
    expect(nine.palaces[1]).toMatchObject({
      element: "木",
      direction: "东南",
      trigram: "巽",
    });
    expect(palaceCountOf(six)).toBe(6);
  });
});

describe("混合导入、历史与分享", () => {
  it("九神与旧六神记录共存，各自按 ruleId 复算", () => {
    for (const record of [baseTimeRecord, baseManualRecord, jiuTimeRecord, jiuManualRecord]) {
      expect(validateRecord(record)).toEqual(record);
    }
    expect(palaceViews(jiuManualRecord).map((view) => view.name)).toEqual([
      "病符",
      "大安",
      "留连",
    ]);
  });

  it("未知 ruleId 仍以 0–8 下标容错导入", () => {
    const raw = { ...baseTimeRecord, ruleId: "unknown-pack", palaces: [0, 0, 8] };
    expect(validateRecord(raw).palaces).toEqual([0, 0, 8]);
  });

  it("历史落宫筛选覆盖九宫新增三宫", () => {
    const records: DivinationRecord[] = [
      { ...baseTimeRecord, id: "a", palaces: [0, 0, 6] },
      { ...baseTimeRecord, id: "b", palaces: [0, 0, 7] },
      { ...baseTimeRecord, id: "c", palaces: [0, 0, 8] },
    ];
    expect(filterRecords(records, "", "all", 6).map((item) => item.id)).toEqual(["a"]);
    expect(filterRecords(records, "", "all", 7).map((item) => item.id)).toEqual(["b"]);
    expect(filterRecords(records, "", "all", 8).map((item) => item.id)).toEqual(["c"]);
  });

  it("九神批封展示八卦眉题，分享文本与 PNG 共用脱敏文案", () => {
    const record: DivinationRecord = { ...jiuManualRecord, palaces: [0, 0, 8] };
    const judgement = sealJudgement(record)!;
    expect(judgement.headline).toBe("天德 · 乾金 · 吉");
    expect(judgement.system).toBe("nine");
    expect(judgement.trigram).toBe("乾");
    expect(judgement.direction).toBe("西北");
    expect(judgement.color).toBe("白");

    const shared = shareText({ ...record, question: "不可外传的私事" });
    expect(shared.text).toContain("壬境 · 九神判笺");
    expect(shared.text).not.toContain("不可外传的私事");
    expect(shared.hasQuestion).toBe(false);
  });

  it("同一手输 1·1·2 在六神与九神下批封内容彻底不同", () => {
    const six: DivinationRecord = {
      ...baseManualRecord,
      id: "66666666-6666-4666-8666-666666666666",
      ruleId: "xiaoliu-v1.1",
      inputs: [1, 1, 2],
      palaces: chant(1, 1, 2),
      timePalaces: chantByTime(1, 1, 1),
    };
    const nine: DivinationRecord = {
      ...baseManualRecord,
      id: "77777777-7777-4777-8777-777777777777",
      ruleId: "jiushen-v1",
      inputs: [1, 1, 2],
      palaces: chant(1, 1, 2, 9),
      timePalaces: chantByTime(1, 1, 1, 9),
    };
    expect(six.palaces).toEqual([0, 0, 1]);
    expect(nine.palaces).toEqual([0, 0, 1]);

    const sixSeal = sealJudgement(six)!;
    const nineSeal = sealJudgement(nine)!;
    expect(sixSeal.system).toBe("six");
    expect(nineSeal.system).toBe("nine");
    expect(sixSeal.headline).toContain("玄武水");
    expect(nineSeal.headline).toContain("巽木");
    expect(sixSeal.direction).toBe("北");
    expect(nineSeal.direction).toBe("东南");
    expect(sixSeal.color).toBe("黑");
    expect(nineSeal.color).toBe("青");
    expect(sixSeal.relation).toContain("水生木");
    expect(nineSeal.relation).toContain("木木比和");
    expect(nineSeal.verdict).not.toBe(sixSeal.verdict);
    expect(nineSeal.dimensions.map((item) => item.text)).not.toEqual(
      sixSeal.dimensions.map((item) => item.text),
    );
  });

  it("九神手输 1·1·7 / 1·1·9 分别落病符 / 天德", () => {
    for (const [n, index, name] of [
      [7, 6, "病符"],
      [9, 8, "天德"],
    ] as const) {
      const record: DivinationRecord = {
        ...baseManualRecord,
        ruleId: "jiushen-v1",
        inputs: [1, 1, n],
        palaces: chant(1, 1, n, 9),
      };
      expect(record.palaces).toEqual([0, 0, index]);
      const judgement = sealJudgement(record)!;
      expect(judgement.stageNames[2]).toBe(name);
      expect(judgement.system).toBe("nine");
    }
  });
});
