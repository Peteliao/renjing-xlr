import { describe, expect, it } from "vitest";
import {
  DIMENSION_LABELS,
  entropyLines,
  entropySummary,
  lunarText,
  modeLabel,
  palaceViews,
  rulePackKnown,
  sealJudgement,
  shichenName,
  wallClock,
} from "../../src/ui/present";
import { baseEntropyRecord, baseManualRecord, baseTimeRecord } from "../helpers/fixtures";

describe("present 文案与降级", () => {
  it("时辰与农历文案", () => {
    expect(shichenName(1)).toBe("子");
    expect(shichenName(12)).toBe("亥");
    expect(shichenName(13)).toBe("未知");
    expect(lunarText({ year: 2023, month: 2, isLeap: true, day: 1, shichen: 3 })).toBe(
      "农历 2023 年闰2 月 1 日 · 寅时",
    );
  });

  it("模式文案区分三类来源", () => {
    expect(modeLabel(baseTimeRecord)).toBe("时间起课");
    expect(modeLabel(baseManualRecord)).toBe("手动报数");
    expect(modeLabel(baseEntropyRecord)).toBe("报数起课（环境熵）");
  });

  it("已知规则包给出释义，未知 ruleId 降级为仅宫名", () => {
    const known = palaceViews(baseTimeRecord);
    expect(known.map((palace) => palace.name)).toEqual(["大安", "大安", "大安"]);
    expect(known[0]).toMatchObject({ element: "木", auspice: "吉", deity: "青龙" });
    expect(known[0].summary).toBeTruthy();
    expect(rulePackKnown(baseTimeRecord)).toBe(true);

    const unknown = palaceViews({ ...baseTimeRecord, ruleId: "unknown-pack" });
    expect(unknown).toEqual([
      { index: 0, name: "大安" },
      { index: 0, name: "大安" },
      { index: 0, name: "大安" },
    ]);
    expect(rulePackKnown({ ...baseTimeRecord, ruleId: "unknown-pack" })).toBe(false);
  });

  it("壁钟时刻按记录时区还原", () => {
    const taipei = wallClock(baseTimeRecord);
    const utc = wallClock({ anchor: baseTimeRecord.anchor, timezone: "UTC" });

    expect(taipei.degraded).toBe(false);
    expect(taipei.text).not.toBe(utc.text);
  });

  it("非法时区回退 UTC 并标注", () => {
    const result = wallClock({ anchor: baseTimeRecord.anchor, timezone: "Not/AZone" });

    expect(result.degraded).toBe(true);
    expect(result.text).toBe(wallClock({ anchor: baseTimeRecord.anchor, timezone: "UTC" }).text);
  });

  it("非法时间回退为原始字符串并标注", () => {
    expect(wallClock({ anchor: "not-a-date", timezone: "UTC" })).toEqual({
      text: "not-a-date",
      degraded: true,
    });
  });

  it("熵源状态文案：failed 用中性表述，不渲染成错误警报", () => {
    const lines = entropyLines({
      providers: [
        { name: "crypto", status: "used", bytes: 32 },
        { name: "interaction", status: "skipped", bytes: 0, reason: "unavailable" },
        { name: "performance", status: "failed", bytes: 0, reason: "timeout" },
      ],
      fallback: false,
    });

    expect(lines.map((line) => line.label)).toEqual([
      "基础随机数（CSPRNG）",
      "交互时序",
      "性能时序",
    ]);
    expect(lines[0].text).toBe("已参与（32 字节）");
    expect(lines[1].text).toBe("本机不可用，未参与");
    expect(lines[2].text).toBe("本次未赶上窗口，已由基础随机数完成");
    expect(lines[2].text).not.toMatch(/错误|失败|异常/);
  });

  it("未知来源名与未知原因有兜底文案", () => {
    const lines = entropyLines({
      providers: [{ name: "audio", status: "skipped", bytes: 0, reason: "whatever" }],
      fallback: true,
    });

    expect(lines[0].label).toBe("audio");
    expect(lines[0].text).toBe("未参与");
  });

  it("熵摘要区分是否仅由基础随机数完成", () => {
    expect(entropySummary({ providers: [], fallback: true })).toBe("本次仅由基础随机数完成");
    expect(entropySummary({ providers: [], fallback: false })).toBe(
      "本次由基础随机数与环境采样共同完成",
    );
  });
});

describe("批封视图", () => {
  it("已知规则包按 p1→p3 组装三才、合批与五维", () => {
    const record = {
      ...baseTimeRecord,
      palaces: [0, 1, 2] as [number, number, number],
    };
    const view = sealJudgement(record)!;

    expect(view.headline).toBe("速喜 · 朱雀火 · 吉");
    expect(view.direction).toBe("南");
    expect(view.color).toBe("红");
    expect(view.extras.lostItem).toBe(
      "寻回速度偏快，多半就在亮处或常用动线上，问问同行或身边见过的人很快就有线索。",
    );
    expect(view.extras.weather).toContain("骤雨初歇");
    expect(view.stages.map((stage) => stage.label)).toEqual(["初境", "过程", "归宿"]);
    expect(view.stages.map((stage) => stage.name)).toEqual(["大安", "留连", "速喜"]);
    expect(view.stages[2].text).toContain("见好落袋");
    expect(view.relation).toBe("水克火 · 过程制归宿");
    expect(view.verdict).toBeTruthy();
    expect(view.summary).toContain("阴云拨开");
    expect(view.dimensions.map((dimension) => dimension.label)).toEqual([
      "谋事",
      "财物",
      "感情",
      "出行",
      "身心",
    ]);
    expect(view.dimensions[0].text).toBe(
      "推进高效、联络顺畅，适合主动沟通、呈递方案并推进核心决策，留意文书笔误。",
    );
  });

  it("未知 ruleId 返回 undefined 以走降级展示", () => {
    expect(sealJudgement({ ...baseTimeRecord, ruleId: "unknown-pack" })).toBeUndefined();
  });

  it("五维标签覆盖全部维度", () => {
    expect(DIMENSION_LABELS).toEqual({
      career: "谋事",
      wealth: "财物",
      relationship: "感情",
      travel: "出行",
      wellbeing: "身心",
    });
  });
});
