import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import HelpDialog from "../../src/components/HelpDialog.vue";
import { setLocalePreference } from "../../src/ui/locale";

const render = (): Promise<string> => renderToString(createSSRApp(HelpDialog));

describe("起课说明弹窗", () => {
  it("触发按钮声明弹出 dialog 语义", async () => {
    const html = await render();
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain("起课说明");
  });

  it("原生 dialog 有可访问名称与关闭按钮", async () => {
    const html = await render();
    expect(html).toContain("<dialog");
    expect(html).toContain('aria-labelledby="help-title"');
    expect(html).toContain('id="help-title"');
    expect(html).toContain('aria-label="关闭起课说明"');
  });

  it("七节折叠卡：仅「怎么用」默认展开，其余六节默认折叠", async () => {
    const html = await render();
    const folds = html.match(/<details[^>]*>/g) ?? [];
    expect(folds).toHaveLength(7);
    expect((html.match(/<summary/g) ?? []).length).toBe(7);
    const [first, ...rest] = folds;
    expect(first).toBeDefined();
    expect(/\sopen/.test(first ?? "")).toBe(true);
    expect(rest.some((tag) => /\sopen/.test(tag))).toBe(false);

    for (const title of [
      "怎么用",
      "为何提供「报数起课」与「可选传感器采样」",
      "小六壬的由来：历占源流与民间掌故",
      "九神九宫的由来与两体系核心差异",
      "三宫之意与批断边界",
      "换日口径为何有两种：子初（23:00）与子正（00:00）的流派分歧",
      "已正式核验的规则包与版本机制",
    ]) {
      expect(html).toContain(title);
    }
  });

  it("怎么用四步与传感器实验说明齐全", async () => {
    const html = await render();
    expect((html.match(/<li/g) ?? []).length).toBe(9);
    expect(html).toContain("长按掌心 0.6 秒聚气");
    expect(html).toContain("展笺见批");
    expect(html).toContain("检索、回看与导出备份");
    expect(html).not.toContain("对比与导出备份");
    expect(html).toContain("设备传感器噪声采样（实验）");
    expect(html).toContain("绝不虚构「硬件物理真随机」或「熵值评分」");
  });

  it("源流段落带版本学限定语，与溯源文档口径一致", async () => {
    const html = await render();
    expect(html).toContain("按常见术数史与文献线索（具体演变脉络仍待学术版本学细考）");
    expect(html).toContain("《事林广记》");
    expect(html).toContain("《增补许真君万全玉匣记》");
  });

  it("九神掌位按三指三节写全，且不再出现旧错字", async () => {
    const html = await render();
    expect(html).toContain("食指（左列）：上节 2 留连（巽·东南）、中节 1 大安（震·正东）、下节 8 桃花（艮·东北）");
    expect(html).toContain("中指（中列）：上节 3 速喜（离·正南）、中节 6 空亡（中·中央）、下节 5 小吉（坎·正北）");
    expect(html).toContain("无名指（右列）：上节 7 病符（坤·西南）、中节 4 赤口（兑·正西）、下节 9 天德（乾·西北）");
    expect(html).not.toContain("中留连下桃花");
  });

  it("过时的未核验条目已删除，改为已核验规则包与版本机制", async () => {
    const html = await render();
    expect(html).not.toContain("规则包未核验是什么意思");
    expect(html).not.toContain("当前规则文案仍在校订");
    expect(html).toContain("已正式核验的规则包与版本机制");
    expect(html).toContain("xiaoliu-v1.1");
    expect(html).toContain("jiushen-v1");
  });

  it("折叠卡纯 CSS 控制，不含静态内联 style", async () => {
    const html = await render();
    expect(html).not.toMatch(/style="/);
  });

  it("繁体模式下七节文案完整转换，无简体残留", async () => {
    setLocalePreference("zh-TW");
    try {
      const html = await render();
      expect((html.match(/<details[^>]*>/g) ?? []).length).toBe(7);
      for (const phrase of [
        "小六壬的由來：歷占源流與民間掌故",
        "按常見術數史與文獻線索（具體演變脈絡仍待學術版本學細考）",
        "事林廣記",
        "玉匣記",
        "夜子時",
        "早子時",
        "設備傳感器噪聲採樣（實驗）",
        "已正式核驗的規則包與版本機制",
        "中節 1 大安（震·正東）",
        "檢索、回看與導出備份",
      ]) {
        expect(html).toContain(phrase);
      }
      expect(html).not.toContain("歷佔");
      expect(html).not.toMatch(/[广记时换传课历风门应验证书数与为这样]/);
    } finally {
      setLocalePreference("auto");
    }
  });
});
