// 轻量端到端烟测：严格 CSP 零违规、离线重载后可起课、SW 更新接管。
// 前置：npm run build && npx playwright install chromium（首次）。
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.SMOKE_PORT ?? 4179);
const base = `http://127.0.0.1:${port}/`;
const server = spawn(
  process.execPath,
  [join(root, "scripts", "serve-csp.mjs"), String(port), "127.0.0.1"],
  { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
);
let serverLog = "";
server.stdout.on("data", (chunk) => (serverLog += String(chunk)));
server.stderr.on("data", (chunk) => (serverLog += String(chunk)));

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(base);
      if (response.ok) return;
    } catch {
      // 服务尚未监听
    }
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error(`CSP 烟测服务器未就绪：${serverLog}`);
}

async function startDivination(page) {
  await page.locator('input[name="mode"][value="time"]').check({ force: true });
  await page.getByRole("button", { name: "即刻起课" }).click();
  const skip = page.getByRole("button", { name: "跳过动画" });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.getByRole("heading", { name: "结果" }).waitFor({ timeout: 30_000 });
}

async function switchToNineAndDivine(page) {
  const restart = page.getByRole("button", { name: "再起一课" });
  if (await restart.isVisible().catch(() => false)) await restart.click();
  await page.getByRole("button", { name: "九神九宫" }).click();
  await page.locator('input[name="mode"][value="time"]').check({ force: true });
  await page.getByRole("button", { name: "即刻起课" }).click();

  await page.getByRole("heading", { name: "掐指" }).waitFor({ timeout: 30_000 });
  const marks = await page.locator(".palm__node-order").count();
  assert.equal(marks, 9, "九神切盘后手掌应渲染九个指节序号");
  const skip = page.getByRole("button", { name: "跳过动画" });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.getByRole("heading", { name: "结果" }).waitFor({ timeout: 30_000 });

  const headline = await page.locator(".seal__headline").textContent();
  const meta = await page.locator(".seal__meta").textContent();
  assert.match(headline ?? "", /大安|留连|速喜|赤口|小吉|空亡|病符|桃花|天德/);
  assert.ok(meta?.includes("方位") && meta.includes("象色"), "批封眉题应保留方位与象色");
  assert.equal(await page.evaluate(() => localStorage.getItem("renjing.system")), "nine");
  console.log("✓ 九神九宫切盘、九节点掐指与批封眉题正常，偏好已持久化");
}

async function manualDivine(page, system, n) {
  const restart = page.getByRole("button", { name: "再起一课" });
  if (await restart.isVisible().catch(() => false)) await restart.click();
  await page.getByRole("button", { name: system === "nine" ? "九神九宫" : "传统六神" }).click();
  await page.locator('input[name="mode"][value="manual"]').check({ force: true });
  const inputs = page.locator(".numbers__input");
  for (const [index, value] of [1, 1, n].entries()) await inputs.nth(index).fill(String(value));
  await page.getByRole("button", { name: "即刻起课" }).click();
  const skip = page.getByRole("button", { name: "跳过动画" });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.getByRole("heading", { name: "结果" }).waitFor({ timeout: 30_000 });

  return {
    badge: (await page.locator(".seal__badge").textContent()) ?? "",
    headline: (await page.locator(".seal__headline").textContent()) ?? "",
    meta: (await page.locator(".seal__meta").textContent()) ?? "",
    relation: (await page.locator(".seal__relation").textContent()) ?? "",
    foot: (await page.locator(".seal__foot").textContent()) ?? "",
  };
}

async function compareManualSystems(page) {
  const nine = await manualDivine(page, "nine", 2);
  assert.match(nine.badge, /九神九宫 · 巽宫/);
  assert.match(nine.headline, /留连/);
  assert.ok(nine.meta.includes("巽木") && nine.meta.includes("方位东南") && nine.meta.includes("象色青"));
  assert.match(nine.relation, /木木比和/);
  assert.match(nine.foot, /jiushen-v1/);

  const six = await manualDivine(page, "six", 2);
  assert.match(six.badge, /传统六神/);
  assert.match(six.headline, /留连/);
  assert.ok(six.meta.includes("玄武水") && six.meta.includes("方位北") && six.meta.includes("象色黑"));
  assert.match(six.relation, /水生木/);
  assert.match(six.foot, /xiaoliu-v1\.1/);

  const nineSick = await manualDivine(page, "nine", 7);
  assert.match(nineSick.headline, /病符/);
  assert.ok(nineSick.meta.includes("坤土") && nineSick.meta.includes("方位西南"));
  assert.match(nineSick.foot, /jiushen-v1/);
  console.log("✓ 1·1·2 两体系批封完全不同，1·1·7 九神落病符");
}

async function checkHelpDialog(page) {
  await page.locator(".help-open").click();
  const dialog = page.locator("dialog.help[open]");
  await dialog.waitFor({ timeout: 10_000 });

  const folds = dialog.locator("details.help__fold");
  assert.equal(await folds.count(), 7, "起课说明应有七节折叠卡");
  assert.equal(
    await folds.evaluateAll((nodes) => nodes.filter((node) => node.open).length),
    1,
    "仅「怎么用」默认展开，其余六节默认折叠",
  );

  const deep = folds.nth(2);
  assert.equal(await deep.evaluate((node) => node.open), false);
  await deep.locator("summary").click();
  assert.equal(await deep.evaluate((node) => node.open), true, "点击摘要应展开深读折叠卡");
  assert.match((await deep.textContent()) ?? "", /事林广记/);

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("dialog.help")?.open === false, null, {
    timeout: 5_000,
  });
  assert.equal(
    await page.evaluate(() => document.activeElement?.classList.contains("help-open") ?? false),
    true,
    "Esc 关闭后焦点应回到触发按钮",
  );
  console.log("✓ 起课说明七节折叠卡可切换，Esc 关闭并归还焦点");
}

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ serviceWorkers: "allow" });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations.push({
        directive: event.violatedDirective,
        blockedURI: event.blockedURI,
      });
    });
  });

  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15_000 });

  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
  assert.ok(csp?.includes("script-src 'self'"), "生产构建必须注入页面级 CSP meta");
  assert.ok(!csp.includes("frame-ancestors"), "meta CSP 不得包含 frame-ancestors");
  assert.equal(
    await page.locator("script:not([src]), style").count(),
    0,
    "构建产物不得含内联脚本或内联样式",
  );
  console.log("✓ 严格 CSP 已由 meta 生效，零内联脚本/样式");

  await startDivination(page);
  console.log("✓ 在线起课正常");

  await switchToNineAndDivine(page);

  await compareManualSystems(page);

  const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.locator(".theme-toggle").click();
  await page.locator(".theme-toggle").click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
  await page.locator(".theme-toggle").click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), initialTheme);
  console.log("✓ 主题按钮可在自动/浅色/深色间切换并同步 data-theme");

  await checkHelpDialog(page);

  const twContext = await browser.newContext({ locale: "zh-TW" });
  try {
    const twPage = await twContext.newPage();
    await twPage.goto(base, { waitUntil: "domcontentloaded" });
    await twPage.locator("h1.app__title").waitFor();
    assert.equal(await twPage.evaluate(() => document.documentElement.lang), "zh-Hant");
    assert.match((await twPage.locator(".app__sub").textContent()) ?? "", /環境起課/);
    assert.match((await twPage.locator(".calm__start-btn").textContent()) ?? "", /起課/);

    await twPage.locator(".help-open").click();
    const twDialog = twPage.locator("dialog.help[open]");
    await twDialog.waitFor({ timeout: 10_000 });
    assert.equal(await twDialog.locator("details.help__fold").count(), 7);
    const twText = (await twDialog.textContent()) ?? "";
    for (const phrase of ["事林廣記", "玉匣記", "夜子時", "設備傳感器噪聲採樣（實驗）", "已正式核驗的規則包與版本機制"]) {
      assert.ok(twText.includes(phrase), `繁体弹窗应含「${phrase}」`);
    }
    assert.ok(!twText.includes("歷佔"), "术语「历占」繁体不得误写成「歷佔」");
    assert.ok(!twText.includes("规则包未核验"), "过时的未核验条目不应残留");
    console.log("✓ 繁体环境自动识别，页面文案与 html lang 已切换，起课说明七节繁体完整");
  } finally {
    await twContext.close();
  }

  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("h1.app__title").waitFor();
  await startDivination(page);
  await context.setOffline(false);
  console.log("✓ 离线重载后仍可起课");

  // 让浏览器认为 sw.js 已更新：仅改缓存版本号即可触发安装 / activate / claim。
  // 静态服务逐次读盘，临时改写产物比网络拦截更可靠（Playwright 不拦截 SW 脚本请求）。
  const swPath = join(root, "dist", "sw.js");
  const originalSw = readFileSync(swPath, "utf8");
  const updatedSw = originalSw.replace(
    /const CACHE = "renjing-xlr-[0-9a-f]{12}";/,
    'const CACHE = "renjing-xlr-smoke000001";',
  );
  assert.notEqual(updatedSw, originalSw, "构建产物中的 SW 缓存版本常量未找到");
  writeFileSync(swPath, updatedSw);
  try {
    const controllerChanged = page.evaluate(
      () =>
        new Promise((done) => {
          navigator.serviceWorker.addEventListener("controllerchange", () => done(true), { once: true });
          setTimeout(() => done(false), 15_000);
        }),
    );
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration?.update();
    });
    assert.equal(await controllerChanged, true, "新 SW 应完成安装并通过 clients.claim 接管页面");
    const cacheNames = await page.evaluate(() => caches.keys());
    assert.ok(cacheNames.some((name) => name.includes("smoke000001")), "新版本缓存应已生效");
    assert.ok(cacheNames.every((name) => name.startsWith("renjing-xlr-")), "不得残留其他项目缓存");
    console.log("✓ SW 更新安装并接管，旧缓存按前缀清理");
  } finally {
    writeFileSync(swPath, originalSw);
  }

  const violations = await page.evaluate(() => window.__cspViolations ?? []);
  assert.deepEqual(violations, [], `严格 CSP 下出现 securitypolicyviolation：${JSON.stringify(violations)}`);
  console.log("✓ securitypolicyviolation 计数为 0");
  console.log("Playwright 烟测全部通过");
} finally {
  await browser?.close();
  server.kill();
}
