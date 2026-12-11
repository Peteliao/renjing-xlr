// 生成 README 展示用截图：默认六神与九神九宫，桌面与手机首屏。
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const base = process.env.SCREENSHOT_BASE ?? "http://127.0.0.1:4173/";
const outDir = join(root, "docs", "screenshots");
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ headless: true });

async function prepare(name, viewport, prefs, isMobile = false) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    isMobile,
    hasTouch: isMobile,
    colorScheme: "light",
  });
  const page = await context.newPage();
  await page.addInitScript((values) => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, prefs);
  await page.goto(base, { waitUntil: "networkidle" });
  await page.locator(".calm__start-btn").waitFor({ timeout: 30_000 });
  await page.waitForTimeout(400);
  return { context, page, name };
}

async function shot({ page, name }) {
  const path = join(outDir, name);
  await page.screenshot({ path });
  console.log(`✓ ${name}`);
}

async function jiushenResult({ page, name }) {
  await page.locator('input[name="mode"][value="manual"]').check({ force: true });
  const inputs = page.locator(".numbers__input");
  for (const [index, value] of [1, 1, 7].entries()) await inputs.nth(index).fill(String(value));
  await page.getByRole("button", { name: "即刻起课" }).click();
  const skip = page.getByRole("button", { name: "跳过动画" });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.locator(".seal").waitFor({ timeout: 30_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await shot({ page, name });
}

try {
  const sixDesktop = await prepare(
    "desktop.png",
    { width: 1440, height: 1000 },
    { "renjing.system": "six", "renjing.locale": "zh-CN", "renjing.theme": "light" },
  );
  await shot(sixDesktop);
  await sixDesktop.context.close();

  const sixMobile = await prepare(
    "mobile.png",
    { width: 375, height: 812 },
    { "renjing.system": "six", "renjing.locale": "zh-CN", "renjing.theme": "light" },
    true,
  );
  await shot(sixMobile);
  await sixMobile.context.close();

  const nineDesktop = await prepare(
    "jiushen-desktop.png",
    { width: 1440, height: 1000 },
    { "renjing.system": "nine", "renjing.locale": "zh-CN", "renjing.theme": "light" },
  );
  await jiushenResult(nineDesktop);
  await nineDesktop.context.close();

  const nineMobile = await prepare(
    "jiushen-mobile.png",
    { width: 375, height: 812 },
    { "renjing.system": "nine", "renjing.locale": "zh-CN", "renjing.theme": "light" },
    true,
  );
  await shot(nineMobile);
  await nineMobile.context.close();
} finally {
  await browser.close();
}
