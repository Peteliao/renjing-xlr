import { describe, expect, it } from "vitest";
import {
  PROMO_COPY,
  PROMO_LANG_LABELS,
  PROMO_SET_IDS,
  PROMO_SET_LABELS,
  PROMO_THEME_LABELS,
  PROMO_UI,
  defaultPromoUrl,
  renderPromoShare,
  type PromoLang,
} from "../../src/ui/promoCopy";

const LANGS: readonly PromoLang[] = ["zh-CN", "zh-TW"];

describe("推广文案与网址", () => {
  it("3 套 × 2 语言文案齐全，繁体词典不含简体错字", () => {
    for (const lang of LANGS) {
      expect(PROMO_UI[lang].title).toBeTruthy();
      expect(PROMO_LANG_LABELS[lang]).toBeTruthy();
      expect(PROMO_THEME_LABELS[lang].light).toBeTruthy();
      expect(PROMO_THEME_LABELS[lang].dark).toBeTruthy();
      for (const set of PROMO_SET_IDS) {
        const copy = PROMO_COPY[lang][set];
        expect(PROMO_SET_LABELS[lang][set]).toBeTruthy();
        expect(copy.title).toBeTruthy();
        expect(copy.subtitle).toBeTruthy();
        expect(copy.cards).toHaveLength(3);
        for (const card of copy.cards) {
          expect(card.title).toBeTruthy();
          expect(card.body).toBeTruthy();
        }
        expect(copy.footer).toBeTruthy();
        expect(copy.share).toContain("{{URL}}");
      }
    }
    expect(PROMO_COPY["zh-TW"].privacy.cards[2].body).toContain("不上傳問題與行為資料");
    expect(PROMO_COPY["zh-TW"].seal.subtitle).toContain("生剋");
  });

  it("URL 占位符被完整替换，文案中不再残留 {{URL}}", () => {
    const url = "https://peteliao.github.io/renjing-xlr/";
    for (const lang of LANGS) {
      for (const set of PROMO_SET_IDS) {
        const text = renderPromoShare(lang, set, url);
        expect(text).toContain(url);
        expect(text).not.toContain("{{URL}}");
        expect(
          ["传统文化娱乐参考", "傳統文化娛樂參考", "僅供傳統文化娛樂參考"].some((phrase) =>
            text.includes(phrase),
          ),
        ).toBe(true);
      }
    }
  });

  it("无浏览器环境时回落到正式线上网址", () => {
    expect(defaultPromoUrl()).toMatch(/^https:\/\/peteliao\.github\.io\/renjing-xlr\/$/);
  });
});
