import { describe, expect, it } from "vitest";
import { encode } from "uqr";
import { drawPromoPoster, POSTER_HEIGHT, POSTER_WIDTH } from "../../src/ui/promoCanvas";
import { PROMO_SET_IDS, type PromoLang, type PromoThemeMode } from "../../src/ui/promoCopy";

interface StubContext {
  fillRectCalls: number;
  fillTextCalls: number;
  context: CanvasRenderingContext2D;
}

function stubContext(): StubContext {
  const counter = { fillRectCalls: 0, fillTextCalls: 0 };
  const context = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 0,
    font: "",
    textAlign: "",
    textBaseline: "",
    save() {},
    restore() {},
    setTransform() {},
    translate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arcTo() {},
    arc() {},
    quadraticCurveTo() {},
    fill() {},
    stroke() {},
    fillRect() {
      counter.fillRectCalls += 1;
    },
    fillText() {
      counter.fillTextCalls += 1;
    },
    measureText(text: string) {
      return { width: text.length * 12 };
    },
  };
  return {
    get fillRectCalls() {
      return counter.fillRectCalls;
    },
    get fillTextCalls() {
      return counter.fillTextCalls;
    },
    context: context as unknown as CanvasRenderingContext2D,
  };
}

describe("推广海报二维码与绘制", () => {
  it("uqr 在本地生成非空二维码矩阵", () => {
    const qr = encode("https://peteliao.github.io/renjing-xlr/", { ecc: "M", border: 0 });
    expect(qr.size).toBeGreaterThan(0);
    expect(qr.data.length).toBe(qr.size);
    expect(qr.data.some((row) => row.some(Boolean))).toBe(true);
  });

  it("3 套 × 2 主题 × 2 语言均可在 Canvas 上绘制且含二维码模块", () => {
    const url = "https://peteliao.github.io/renjing-xlr/";
    for (const set of PROMO_SET_IDS) {
      for (const theme of ["light", "dark"] as PromoThemeMode[]) {
        for (const lang of ["zh-CN", "zh-TW"] as PromoLang[]) {
          const stub = stubContext();
          expect(() =>
            drawPromoPoster(stub.context, { set, theme, lang, url }),
          ).not.toThrow();
          expect(stub.fillRectCalls).toBeGreaterThan(20);
          expect(stub.fillTextCalls).toBeGreaterThan(10);
        }
      }
    }
    expect(POSTER_WIDTH).toBe(900);
    expect(POSTER_HEIGHT).toBe(1500);
  });
});
