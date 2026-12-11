import { describe, expect, it } from "vitest";
import { chant } from "../../src/core/divination/chant";
import { baseManualRecord } from "../helpers/fixtures";
import { detectLocale, locale, setLocalePreference, t } from "../../src/ui/locale";
import { sealJudgement } from "../../src/ui/present";

describe("简繁自动识别与文案转换", () => {
  it("按浏览器语言识别繁体地区，其余默认简体", () => {
    expect(detectLocale(["zh-TW", "zh-CN"])).toBe("zh-TW");
    expect(detectLocale(["zh-HK"])).toBe("zh-TW");
    expect(detectLocale(["zh-MO"])).toBe("zh-TW");
    expect(detectLocale(["zh-Hant-TW"])).toBe("zh-TW");
    expect(detectLocale(["zh-CN", "en-US"])).toBe("zh-CN");
    expect(detectLocale(["en-US"])).toBe("zh-CN");
  });

  it("手动切换繁体后规则包释义、方位与批封正文均转换", () => {
    setLocalePreference("zh-TW");
    try {
      expect(locale.value).toBe("zh-TW");
      expect(t("壬境判笺 巽木 方位东南 象色青")).toBe("壬境判箋 巽木 方位東南 象色青");

      const record = {
        ...baseManualRecord,
        ruleId: "jiushen-v1",
        inputs: [1, 1, 2] as [number, number, number],
        palaces: chant(1, 1, 2, 9),
      };
      const judgement = sealJudgement(record)!;
      expect(judgement.headline).toBe("留連 · 巽木 · 平");
      expect(judgement.direction).toBe("東南");
      expect(judgement.color).toBe("青");
      expect(judgement.relation).toContain("木木比和");
      expect(judgement.stages[0].label).toBe("初境");
    } finally {
      setLocalePreference("auto");
    }
  });
});
