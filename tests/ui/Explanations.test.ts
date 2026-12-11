import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import CalmPanel from "../../src/components/CalmPanel.vue";
import HistoryPanel from "../../src/components/HistoryPanel.vue";
import ResultPanel from "../../src/components/ResultPanel.vue";
import { InteractionProvider } from "../../src/core/entropy/InteractionProvider";
import type { DayBoundary, LunarSnapshot } from "../../src/types/domain";
import type { DivineMode } from "../../src/ui/useDivination";
import { baseTimeRecord } from "../helpers/fixtures";

const lunar: LunarSnapshot = { year: 2026, month: 11, isLeap: false, day: 1, shichen: 1 };

const renderCalm = (mode: DivineMode): Promise<string> =>
  renderToString(
    createSSRApp(CalmPanel, {
      lunar,
      dayBoundary: "00:00" as DayBoundary,
      mode,
      question: "",
      manualNumbers: ["", "", ""] as [string, string, string],
      busy: false,
      interaction: new InteractionProvider(),
    }),
  );

describe("起课页说明", () => {
  it("三种起课方式各有就地说明", async () => {
    expect(await renderCalm("entropy")).toContain("由触摸与时序采样生成三数");
    expect(await renderCalm("time")).toContain("同一时辰结果固定");
    expect(await renderCalm("manual")).toContain("自报 1–999 三个整数");
  });

  it("起课页仅轻量展示换日状态，设置不占主流程", async () => {
    const html = await renderCalm("entropy");
    expect(html).toContain("00:00 换日");
    expect(html).not.toContain("换日口径");
    expect(html).not.toContain("更多设置");
  });
});

describe("结果与历史说明", () => {
  it("结果页说明三宫与批封的阅读顺序", async () => {
    const html = await renderToString(createSSRApp(ResultPanel, { record: baseTimeRecord, startOpen: true }));
    expect(html).toContain("从初到终看事情脉络");
    expect(html).toContain("批语以归宿宫为主");
  });

  it("历史页说明仅存本机并建议导出备份", async () => {
    const html = await renderToString(
      createSSRApp(HistoryPanel, {
        records: [],
        exportRecords: async () => "",
        previewImport: async () => ({
          summary: { imported: 0, duplicates: 0, rejected: [], timezoneUnverified: 0 },
          accepted: [],
        }),
        confirmImport: async () => ({
          imported: 0,
          duplicates: 0,
          rejected: [],
          timezoneUnverified: 0,
        }),
      }),
    );
    expect(html).toContain("记录仅存本机浏览器");
    expect(html).toContain("可导出 JSON 备份或迁移");
  });
});
