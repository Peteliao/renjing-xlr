import { encode } from "uqr";
import { PROMO_COPY, type PromoLang, type PromoSetId, type PromoThemeMode } from "./promoCopy";

export const POSTER_WIDTH = 900;
export const POSTER_HEIGHT = 1500;
export const POSTER_SCALE = 2;

export interface PromoPosterOptions {
  readonly set: PromoSetId;
  readonly theme: PromoThemeMode;
  readonly lang: PromoLang;
  readonly url: string;
}

interface Palette {
  bg: string;
  card: string;
  ink: string;
  accent: string;
  seal: string;
  soft: string;
  mute: string;
  line: string;
  qrInk: string;
  qrPaper: string;
}

const PALETTES: Readonly<Record<PromoThemeMode, Palette>> = {
  light: {
    bg: "#F6F4EF",
    card: "#FFFFFF",
    ink: "#1C2220",
    accent: "#1F5C55",
    seal: "#A63D2F",
    soft: "#E7EFE8",
    mute: "#5B675F",
    line: "#DED7C8",
    qrInk: "#1C2220",
    qrPaper: "#FFFFFF",
  },
  dark: {
    bg: "#121615",
    card: "#1A201F",
    ink: "#E6EBE9",
    accent: "#6FBFB3",
    seal: "#D2B58D",
    soft: "#24302D",
    mute: "#A9B8B2",
    line: "#2C3532",
    qrInk: "#1C2220",
    qrPaper: "#FFFFFF",
  },
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    if (char === "\n") {
      lines.push(line);
      line = "";
      continue;
    }
    if (ctx.measureText(line + char).width > maxWidth && line) {
      lines.push(line);
      line = char;
    } else {
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 99,
): number {
  const lines = wrapLines(ctx, text, maxWidth).slice(0, maxLines);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
  return lines.length * lineHeight;
}

function pill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  palette: Palette,
  font: string,
): void {
  ctx.font = font;
  const width = ctx.measureText(text).width + 34;
  ctx.fillStyle = palette.soft;
  roundRect(ctx, x, y, width, 40, 20);
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + 17, y + 21);
}

function drawHeader(ctx: CanvasRenderingContext2D, palette: Palette): void {
  ctx.fillStyle = palette.accent;
  roundRect(ctx, 60, 54, 64, 64, 18);
  ctx.fill();
  ctx.fillStyle = palette.card;
  ctx.font = "700 34px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("壬", 92, 88);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.ink;
  ctx.font = "700 30px serif";
  ctx.fillText("壬境 RenJing", 146, 88);
  ctx.fillStyle = palette.mute;
  ctx.font = "18px sans-serif";
  ctx.fillText("小六壬 · 六神 / 九神九宫", 146, 115);

  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, 148);
  ctx.lineTo(840, 148);
  ctx.stroke();
}

function drawHero(ctx: CanvasRenderingContext2D, palette: Palette, set: PromoSetId, lang: PromoLang): void {
  const copy = PROMO_COPY[lang][set];
  const setLabel =
    set === "systems"
      ? lang === "zh-CN"
        ? "双体系掌诀"
        : "雙體系掌訣"
      : set === "seal"
        ? lang === "zh-CN"
          ? "展笺见批"
          : "展箋見批"
        : lang === "zh-CN"
          ? "隐私与离线"
          : "隱私與離線";

  pill(ctx, setLabel, 60, 176, palette, "600 18px sans-serif");
  ctx.fillStyle = palette.ink;
  ctx.font = "700 66px serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(copy.title, 60, 286);
  ctx.fillStyle = palette.mute;
  ctx.font = "25px sans-serif";
  drawLines(ctx, copy.subtitle, 60, 330, 780, 38, 2);
}

function drawPanel(ctx: CanvasRenderingContext2D, palette: Palette): void {
  ctx.fillStyle = palette.card;
  roundRect(ctx, 60, 380, 780, 320, 30);
  ctx.fill();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawNode(
  ctx: CanvasRenderingContext2D,
  palette: Palette,
  x: number,
  y: number,
  index: number,
): void {
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.card;
  ctx.font = "700 18px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(index), x, y + 1);
}

function drawHand(ctx: CanvasRenderingContext2D, palette: Palette): void {
  ctx.save();
  ctx.translate(60, 380);

  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  roundRect(ctx, 300, 110, 210, 170, 42);
  ctx.stroke();
  roundRect(ctx, 315, 28, 48, 118, 24);
  ctx.stroke();
  roundRect(ctx, 381, 2, 48, 148, 24);
  ctx.stroke();
  roundRect(ctx, 447, 28, 48, 118, 24);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(304, 214);
  ctx.lineTo(238, 146);
  ctx.lineTo(218, 158);
  ctx.stroke();

  const nodes = [
    [339, 75],
    [339, 210],
    [405, 55],
    [405, 230],
    [471, 75],
    [471, 210],
  ] as const;
  nodes.forEach(([x, y], index) => drawNode(ctx, palette, x, y, index + 1));

  ctx.fillStyle = palette.soft;
  roundRect(ctx, 556, 72, 178, 142, 24);
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.font = "700 58px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("6 × 9", 645, 132);
  ctx.fillStyle = palette.mute;
  ctx.font = "18px sans-serif";
  ctx.fillText("SIX / NINE", 645, 174);
  ctx.restore();
}

function drawSealIllustration(ctx: CanvasRenderingContext2D, palette: Palette, lang: PromoLang): void {
  const labels = lang === "zh-CN" ? ["初境", "过程", "归宿"] : ["初境", "過程", "歸宿"];
  ctx.save();
  ctx.translate(60, 380);

  ctx.fillStyle = palette.soft;
  roundRect(ctx, 110, 54, 560, 220, 26);
  ctx.fill();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  labels.forEach((label, index) => {
    const x = 222 + index * 178;
    ctx.fillStyle = palette.card;
    roundRect(ctx, x - 57, 94, 114, 64, 16);
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = palette.accent;
    ctx.font = "700 24px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x, 127);
    if (index < labels.length - 1) {
      ctx.strokeStyle = palette.mute;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 66, 127);
      ctx.lineTo(x + 112, 127);
      ctx.stroke();
    }
  });

  ctx.fillStyle = palette.seal;
  roundRect(ctx, 333, 182, 114, 72, 12);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 34px serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("壬境", 390, 220);

  ctx.fillStyle = palette.accent;
  ctx.font = "600 18px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("三才 · 脉络", 174, 240);
  ctx.restore();
}

function drawPrivacyIllustration(ctx: CanvasRenderingContext2D, palette: Palette, lang: PromoLang): void {
  ctx.save();
  ctx.translate(60, 380);
  const cx = 390;
  const cy = 150;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.6;
  for (const radius of [62, 104, 146]) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.seal;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 34);
  ctx.lineTo(cx + 44, cy - 12);
  ctx.lineTo(cx + 44, cy + 26);
  ctx.quadraticCurveTo(cx, cy + 78, cx - 44, cy + 26);
  ctx.lineTo(cx - 44, cy - 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 24px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(lang === "zh-CN" ? "本地" : "本機", cx, cy + 14);

  ctx.fillStyle = palette.soft;
  roundRect(ctx, 580, 76, 150, 112, 22);
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.font = "700 22px sans-serif";
  ctx.fillText("CSPRNG", 655, 112);
  ctx.fillStyle = palette.mute;
  ctx.font = "18px sans-serif";
  ctx.fillText(lang === "zh-CN" ? "离线可用" : "離線可用", 655, 150);
  ctx.restore();
}

function drawQr(ctx: CanvasRenderingContext2D, palette: Palette, url: string, x: number, y: number, box: number): void {
  const qr = encode(url, { ecc: "M", boostEcc: true, border: 0 });
  const moduleSize = Math.max(2, Math.floor(box / (qr.size + 8)));
  const quiet = moduleSize * 4;
  const size = moduleSize * (qr.size + 8);
  const left = x + (box - size) / 2;
  const top = y + (box - size) / 2;

  // 深色海报也必须给二维码浅色静区，四周至少 4 个模块。
  ctx.fillStyle = palette.qrPaper;
  roundRect(ctx, left, top, size, size, 8);
  ctx.fill();
  ctx.fillStyle = palette.qrInk;
  qr.data.forEach((row, rowIndex) => {
    row.forEach((dark, colIndex) => {
      if (dark) {
        ctx.fillRect(left + quiet + colIndex * moduleSize, top + quiet + rowIndex * moduleSize, moduleSize, moduleSize);
      }
    });
  });
}

/** 在已应用 2× 缩放的 900×1500 逻辑坐标系中绘制一张推广海报。 */
export function drawPromoPoster(ctx: CanvasRenderingContext2D, options: PromoPosterOptions): void {
  const palette = PALETTES[options.theme];
  const copy = PROMO_COPY[options.lang][options.set];

  ctx.save();
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  // 右上角的淡色圆弧作为纸面装饰，只做低对比背景。
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = palette.soft;
  ctx.beginPath();
  ctx.arc(830, 40, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, POSTER_WIDTH, 10);

  drawHeader(ctx, palette);
  drawHero(ctx, palette, options.set, options.lang);
  drawPanel(ctx, palette);
  if (options.set === "systems") drawHand(ctx, palette);
  else if (options.set === "seal") drawSealIllustration(ctx, palette, options.lang);
  else drawPrivacyIllustration(ctx, palette, options.lang);

  copy.cards.forEach((card, index) => {
    const y = 740 + index * 154;
    ctx.fillStyle = palette.card;
    roundRect(ctx, 60, y, 780, 138, 22);
    ctx.fill();
    ctx.strokeStyle = palette.line;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.soft;
    roundRect(ctx, 84, y + 28, 54, 54, 16);
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.font = "700 24px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), 111, y + 56);

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = palette.accent;
    ctx.font = "700 27px sans-serif";
    ctx.fillText(card.title, 158, y + 52);
    ctx.fillStyle = palette.mute;
    ctx.font = "21px sans-serif";
    drawLines(ctx, card.body, 158, y + 88, 640, 30, 2);
  });

  ctx.fillStyle = palette.card;
  roundRect(ctx, 60, 1224, 780, 206, 24);
  ctx.fill();
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  drawQr(ctx, palette, options.url, 82, 1246, 160);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.ink;
  ctx.font = "700 28px serif";
  ctx.fillText("壬境 RenJing", 278, 1274);
  ctx.fillStyle = palette.mute;
  ctx.font = "17px sans-serif";
  drawLines(ctx, options.url, 278, 1304, 514, 24, 2);

  ctx.fillStyle = palette.seal;
  ctx.font = "600 23px sans-serif";
  drawLines(ctx, copy.footer, 278, 1374, 514, 30, 2);

  ctx.fillStyle = palette.mute;
  ctx.font = "18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    options.lang === "zh-CN"
      ? "纯前端 · 无上传 · 传统文化娱乐参考，不构成任何决策依据"
      : "純前端 · 無上傳 · 傳統文化娛樂參考，不構成任何決策依據",
    POSTER_WIDTH / 2,
    1466,
  );
  ctx.restore();
}
