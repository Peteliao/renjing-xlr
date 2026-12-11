import { describe, expect, it } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import HelpDialog from "../../src/components/HelpDialog.vue";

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

  it("三张说明卡齐全且指向掌诀与三宫", async () => {
    const html = await render();
    expect((html.match(/<article/g) ?? []).length).toBe(3);
    expect((html.match(/<h3/g) ?? []).length).toBe(4);
    expect(html).toContain("为何报数起课");
    expect(html).toContain("左手六宫");
    expect(html).toContain("三宫之意");
    expect(html).toContain("每一段的起点计入第一位");
    expect(html).toContain("不作吉凶保证");
  });

  it("提供四步操作说明与规则包 FAQ", async () => {
    const html = await render();
    expect(html).toContain("怎么用");
    expect((html.match(/<li/g) ?? []).length).toBe(4);
    expect(html).toContain("按住掌心至起课");
    expect(html).toContain("规则包未核验是什么意思");
    expect(html).toContain("不作为正式发布或决策依据");
  });
});
