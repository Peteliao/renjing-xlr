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

function drawHand(ctx: CanvasRenderingContext2D, palette: Palette): void {
  const nodes = [
    { x: 350, y: 330 },
    { x: 350, y: 130 },
    { x: 450, y: 70 },
    { x: 550, y: 130 },
    { x: 550, y: 330 },
    { x: 450, y: 300 },
  ];
  ctx.strokeStyle = palette.accent;
  ctx.fillStyle = palette.card;
  ctx.lineWidth = 6;
  roundRect(ctx, 300, 60, 300, 340, 90);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  nodes.forEach((node, index) => {
    if (index === 0) ctx.moveTo(node.x, node.y);
    else ctx.lineTo(node.x, node.y);
  });
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  nodes.forEach((node, index) => {
    ctx.beginPath();
    ctx.arc(node.x, node.y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = palette.card;
    ctx.font = "600 22px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), node.x, node.y + 1);
    ctx.fillStyle = palette.accent;
  });
}

function drawSeal(ctx: CanvasRenderingContext2D, palette: Palette, lang: PromoLang): void {
  const labels = lang === "zh-CN" ? ["初境", "过程", "归宿"] : ["初境", "過程", "歸宿"];
  ctx.fillStyle = palette.card;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 5;
  roundRect(ctx, 235, 85, 430, 260, 24);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.font = "600 30px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  labels.forEach((label, index) => {
    const x = 310 + index * 140;
    ctx.fillStyle = palette.soft;
    roundRect(ctx, x - 58, 125, 116, 60, 16);
    ctx.fill();
    ctx.fillStyle = palette.accent;
    ctx.fillText(label, x, 156);
    if (index < labels.length - 1) {
      ctx.strokeStyle = palette.mute;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 70, 156);
      ctx.lineTo(x + 122, 156);
      ctx.stroke();
    }
  });
  ctx.fillStyle = palette.seal;
  roundRect(ctx, 365, 220, 170, 90, 12);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 46px serif";
  ctx.fillText("壬境", 450, 266);
}

function drawPrivacy(ctx: CanvasRenderingContext2D, palette: Palette, lang: PromoLang): void {
  const cx = 450;
  const cy = 210;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 6;
  for (const radius of [60, 100, 140]) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = palette.seal;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 12);
  ctx.lineTo(cx - 42, cy + 32);
  ctx.lineTo(cx - 42, cy + 74);
  ctx.quadraticCurveTo(cx, cy + 132, cx + 42, cy + 74);
  ctx.lineTo(cx + 42, cy + 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 30px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(lang === "zh-CN" ? "本地" : "本機", cx, cy + 68);
}

function drawQr(ctx: CanvasRenderingContext2D, palette: Palette, url: string): void {
  const qr = encode(url, { ecc: "M", boostEcc: true, border: 0 });
  const modules = qr.data;
  const moduleSize = Math.max(2, Math.floor(180 / (qr.size + 8)));
  const quiet = moduleSize * 4;
  const size = moduleSize * (qr.size + 8);
  const x = 70 + (180 - size) / 2;
  const y = 1210 + (180 - size) / 2;

  // 玄青深色海报也必须给二维码浅色静区，四周至少 4 个模块，避免反色码扫不出。
  ctx.fillStyle = palette.qrPaper;
  roundRect(ctx, x, y, size, size, 8);
  ctx.fill();
  ctx.fillStyle = palette.qrInk;
  modules.forEach((row, rowIndex) => {
    row.forEach((dark, colIndex) => {
      if (dark) {
        ctx.fillRect(x + quiet + colIndex * moduleSize, y + quiet + rowIndex * moduleSize, moduleSize, moduleSize);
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
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, POSTER_WIDTH, 12);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.accent;
  ctx.font = "600 26px sans-serif";
  ctx.fillText("壬境 RenJing · 传统文化起课工具", 70, 86);
  ctx.fillStyle = palette.ink;
  ctx.font = "700 62px serif";
  ctx.fillText(copy.title, 70, 168);
  ctx.fillStyle = palette.mute;
  ctx.font = "28px sans-serif";
  ctx.fillText(copy.subtitle, 70, 216);

  ctx.fillStyle = palette.soft;
  roundRect(ctx, 70, 260, 760, 330, 28);
  ctx.fill();

  // 插图坐标以海报顶部为基准，统一下移到插图卡片内；save/restore 隔离 textAlign 等绘图状态。
  ctx.save();
  ctx.translate(0, 200);
  if (options.set === "systems") drawHand(ctx, palette);
  else if (options.set === "seal") drawSeal(ctx, palette, options.lang);
  else drawPrivacy(ctx, palette, options.lang);
  ctx.restore();

  copy.cards.forEach((card, index) => {
    const y = 620 + index * 190;
    ctx.fillStyle = palette.card;
    roundRect(ctx, 70, y, 760, 164, 22);
    ctx.fill();
    ctx.strokeStyle = palette.soft;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = palette.seal;
    ctx.font = "700 26px sans-serif";
    ctx.fillText(`${index + 1}`, 100, y + 54);
    ctx.fillStyle = palette.accent;
    ctx.font = "700 30px sans-serif";
    ctx.fillText(card.title, 142, y + 54);
    ctx.fillStyle = palette.ink;
    ctx.font = "25px sans-serif";
    drawLines(ctx, card.body, 142, y + 100, 640, 36, 2);
  });

  ctx.fillStyle = palette.card;
  roundRect(ctx, 70, 1190, 760, 230, 24);
  ctx.fill();
  drawQr(ctx, palette, options.url);

  ctx.fillStyle = palette.accent;
  ctx.font = "700 30px sans-serif";
  ctx.fillText("壬境 RenJing", 280, 1250);
  ctx.fillStyle = palette.ink;
  ctx.font = "24px sans-serif";
  drawLines(ctx, options.url, 280, 1292, 510, 32, 2);
  ctx.fillStyle = palette.seal;
  ctx.font = "600 25px sans-serif";
  ctx.fillText(copy.footer, 280, 1370);

  ctx.fillStyle = palette.mute;
  ctx.font = "20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    options.lang === "zh-CN"
      ? "纯前端 · 无上传 · 传统文化娱乐参考，不构成任何决策依据"
      : "純前端 · 無上傳 · 傳統文化娛樂參考，不構成任何決策依據",
    POSTER_WIDTH / 2,
    1458,
  );
  ctx.restore();
}
