import { describe, expect, it } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import CollectStage from "../../src/components/CollectStage.vue";

const render = (persisting: boolean): Promise<string> =>
  renderToString(createSSRApp({ render: () => h(CollectStage, { skipped: false, persisting }) }));

describe("采集中取消按钮边界", () => {
  it("采集阶段取消按钮可用", async () => {
    const html = await render(false);
    expect(html).toContain("取消本次起课");
    expect(html).not.toContain("disabled");
  });

  it("进入持久化写入后取消按钮禁用", async () => {
    const html = await render(true);
    expect(html).toContain("disabled");
    expect(html).toContain("正在写入，不可取消");
  });
});
