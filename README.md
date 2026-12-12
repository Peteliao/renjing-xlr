# 壬境 RenJing · 小六壬环境起课系统

**壬境（RenJing）** 是一个纯前端、零后端的小六壬起课 PWA：把「以时为基、以境为引」落实为三种取数方式——环境熵报数、时间起课、手动报数——再按所选体系推演传统六神六宫或九神九宫。所有计算在本机完成，无账号、无上传、无第三方分析，断网也能继续起课与查看历史。

> **在线正式版：<https://peteliao.github.io/renjing-xlr/>**
> 
> 当前为 **已核验正式版**：默认规则包为 `xiaoliu-v1.1`（`verified: true`，底稿见 `docs/rulepack-xiaoliu-v1.1.md`）；九神九宫 `jiushen-v1`（`verified: true`）已由项目所有者签字放行，可在起课页切换，底稿见 [《九神小六壬核验底稿》](docs/rulepack-jiushen-v1.md)；`xiaoliu-v1` 保留为只读历史兼容包。发布产物由 Vite `buildStart` 内的规则包闸门统一校验 `ALL_RULE_PACKS` 三个内置包，全部结构合法且已核验才生成。版本演进、传本异文与冻结原则见 [《壬境小六壬规则溯源与版本规范》](docs/rule-provenance-and-versioning.md)。

> **说明文档语言 / Documentation language**：[简体中文 README](README.md) · [繁體中文 README](README_zh-TW.md)，两份说明互相链接，可随时切换查看。
>
> **页面语言**：默认自动识别浏览器（`zh-TW` / `zh-HK` / `zh-MO` → 繁體），也可点顶栏「简 / 繁」按钮一键切换；设置页另可选择自动、简体或繁體。切换只影响展示，历史记录与规则复算不受影响。主题同样支持自动跟随系统与顶栏「自动 / 浅色 / 深色」手动切换。

[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![PWA](https://img.shields.io/badge/PWA-offline--ready-1f5c55)](#常见问题)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6f5e)](LICENSE)

## 截图

界面同时提供传统六神与九神九宫两套掌诀，顶栏可切简繁与明暗主题。

**传统六神（默认）**

| 桌面端（1440 × 1000）                       | 移动端（375 × 812 首屏）                     |
| -------------------------------------- | ------------------------------------- |
| ![壬境桌面端 · 传统六神](docs/screenshots/desktop.png) | ![壬境移动端 · 传统六神](docs/screenshots/mobile.png) |

**九神九宫（jiushen-v1）**

| 桌面端（手动 1·1·7 病符批封）                       | 移动端（九宫起课页）                     |
| --------------------------------------------- | -------------------------------- |
| ![壬境桌面端 · 九神九宫](docs/screenshots/jiushen-desktop.png) | ![壬境移动端 · 九神九宫](docs/screenshots/jiushen-mobile.png) |

九神截图展示后天八卦九宫掌位、批封眉题「坤土 · 凶 · 坤宫 · 方位西南 · 象色黄」与 81 组日加时合批；手输 `1·1·7` 落病符，底款标注 `jiushen-v1`。完整口径与复算样例见 [九神核验底稿](docs/rulepack-jiushen-v1.md)。

## 这是什么

壬境面向想认真「起一课」而不是抽一个随机签的人：它把小六壬的六宫映射、掌诀定位与取数过程完整摊开，让每一次结果都能解释、能复盘、能对照。与其说它是一个占卜页面，不如说是一套可审计的起课工具——取数环节允许随机，规则推演保持确定。

它适合三类场景：

- 想按当下时间起课，并回看农历、时辰与换日口径；
- 想用触摸、指针与时序采样生成三数，保留「此刻之境」的不可复现；
- 想手动报三个数，复现某次课或与朋友对照同一组数。

### 为什么不在落宫上再加随机偏移

小六壬的落宫由三数依次顺数决定：首数定位起点，后两数在上一步基础上继续数，最终停在六宫之一。如果在「落宫」上再叠加随机偏移，结果会同时失去术数规则的意义与可复现性——既无法解释为什么停在这一宫，也无法用同一组输入复盘。壬境因此只随机化**取数环节**（环境熵/时间/手报），推演部分严格按规则包执行，并保留每一步的中间宫位。

## 两种掌诀体系

起课页顶行可在「传统六神」与「九神九宫」间紧凑切换，偏好仅存本机；切换只影响新起的一课，已保存记录始终按自身 `ruleId` 复算与展示。

| 体系 | 规则包 | 宫数 / 合批 | 掌位 | 核验底稿 |
| --- | --- | --- | --- | --- |
| 传统六神（默认） | `xiaoliu-v1.1`（`xiaoliu-v1` 为只读历史包） | 6 宫 / 36 组 | 左手六节外圈顺时针 | `docs/rulepack-xiaoliu-v1.1.md`、`docs/rulepack-xiaoliu-v1.md` |
| 九神九宫 | `jiushen-v1` | 9 宫 / 81 组 | 后天八卦洛书九宫，铺满三指九节 | [docs/rulepack-jiushen-v1.md](docs/rulepack-jiushen-v1.md) |

两种体系共用相同的三种取数方式与可复现推演：报数仍取 1–36（对 6 与 9 都无取模偏置），九神按 `mod 9` 接力。关键口径差异是传统六神留连属水，九神按巽宫属木；九神另有坤土病符、艮土桃花与乾金天德。历史页最终落宫筛选覆盖全部九宫，批封眉题显示八卦、方位与象色。

## 三种起课方式

| 模式            | 取数方式                                                                                         | 同刻可复现 | 适合          |
| ------------- | -------------------------------------------------------------------------------------------- | ----- | ----------- |
| **报数起课（环境熵）** | `crypto.getRandomValues` 生成的 CSPRNG 字节，混合触摸/指针轨迹、按压时长与高精度时序采样（可选叠加「设备传感器噪声」实验源），经 SHA-256 派生后拒绝采样，得到 1–36 的三个数 | 否     | 想以当下环境与操作取数 |
| **时间起课**      | 取农历月、日与时辰（子时 = 1 … 亥时 = 12），支持 00:00 午夜换日与 23:00 子初换日两种口径                                    | 是     | 按时辰起课、对照与复盘 |
| **手动报数**      | 自报 1–999 的三个整数                                                                               | 是     | 复现、学习、与他人对照 |

三种模式最后都进入当前体系的落宫规则：首数定起点，后两数依次顺数，产出初、中、终三宫；批语以终宫为主，同时展示中间宫位、五维附参与对应体系的 36 组（六神）或 81 组（九神）日加时合批。

### 可选实验：设备传感器噪声采样

设置页新增独立开关「设备传感器噪声采样（实验）」，**默认关闭**，不联网、不改动任何既有取数路径：

- 拨开开关时先在用户手势内请求一次摄像头授权并立刻释放镜头，避免起课时才弹系统授权窗撑爆 1500ms 采集窗口；非安全上下文、无摄像头或拒绝授权时开关自动回弹并温和提示。
- 开启后报数起课会连拍 9 帧，只取中心 128×128 绿通道的**同坐标跨帧差分最低位**（消除传感器固定模式偏置与画面内容），经 SHA-256 压成 32 字节样本后混入；采样结束、超时或取消时一律在 `finally` 中停掉全部轨道。离屏 `<video>` 静音 + `playsinline`，并等 `readyState >= 2`（首帧已解码）后才开始连拍，避免 iOS Safari 把未就绪的全黑首帧误判成欠曝。
- 自检门槛：平均亮度须避开死黑（≤ 2）与过曝（≥ 253）死区，并对差分比特流跑非零差分率、RCT 与 APT 健康测试；静态重放、全黑、全白或常量差分一律判 `failed`（`underexposed` / `overexposed` / `unhealthy`），本次仍由基础随机数完成。
- 实拍手法：用指腹**虚掩**镜头并留一点微光（或对准柔和灯光 / 白墙），不要死死按严实——压成全黑会因欠曝被自检拒收。
- 图像不展示、不保存、不上传；`<video>` 与 `<canvas>` 均为离屏元素，帧缓存用完即清。
- 开关关闭时起课**不调用任何摄像头 API**，熵报告与基线完全一致。

文案口径：结果页、批封底款与采样明细统一写「设备传感器噪声参与 / 未参与 / 未通过自检」，不写「物理真随机」「TRNG 已认证」，也不显示任何熵值分数。

## 记录、导入与分享

- 历史页顶部提供关键字搜索（所问之事或宫位名），并可按起课模式与最终落宫轻量筛选；落宫胶囊覆盖九神新增的病符、桃花、天德，窄屏横滑不撑破 375px 宽度。
- 导入 JSON 先做只读试算：预览「即将新增 / 重复跳过 / 拒绝」条数与拒绝原因；大包裹每 200 条汇报一次进度并让出主线程，可先导出当前备份，确认后才单事务原子写入。导入记录在历史列表与详情中轻量标注「来自导入」；导出信封带 `appVersion`、`exportedAt` 与该来源标记，旧备份仍可导入。
- 课课明细展示本地公历精确时刻、IANA 时区、农历年月日与闰月、时辰、换日口径及时间起课对照三数；导入记录若使用当前设备 `Intl` 不识别的时区，会明确标注「原时区在当前设备无法核验时间依据，已跳过农历交叉核验」，并在导入报告中计入未核验条数；只要农历交叉核验无法完成（含意外格式化结果）都会标注，不再静默视为完全核验。
- 结果页支持复制判笺文本、保存纯前端 Canvas PNG 或调用系统分享；默认**不包含「所问之事」**，全程无外链请求。

## 工程与安全约束

| 项目  | 实现                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------- |
| 前端栈 | Vue 3.5 + TypeScript 5.9 + Vite 8，无 UI 框架、无运行时外部资源                                                    |
| 后端  | 无。页面不发起任何第三方网络请求，无统计与埋点                                                                               |
| 取数  | Web Crypto CSPRNG + 环境采样，SHA-256 混合、拒绝采样消除取模偏差；**不是 TRNG**                                            |
| 摄像头 | 默认关闭的可选实验源；离屏取帧、只算帧间差分、采完即停轨，不保存不展示不上传图像；`Permissions-Policy: camera=(self)` 仅放行本机 |
| 规则  | `rulepacks/xiaoliu-v1.ts` 只读历史包，`rulepacks/xiaoliu-v1.1.ts` 默认，`rulepacks/jiushen-v1.ts` 九神体系；Vite `buildStart` 调用 `scripts/check-rulepack.mjs` 校验 `ALL_RULE_PACKS` 全部结构与核验状态 |
| 农历  | `lunar-javascript`，覆盖闰月与 00:00 / 23:00 换日；含与香港天文台样本及 ICU 的交叉测试                                        |
| 历史  | IndexedDB 本地保存；默认不存所问之事；导入 JSON 走字段白名单与上限校验（5 MB / 5000 条）                                            |
| CSP | 严格 CSP：`default-src 'self'; script-src 'self'; style-src 'self'; …`；构建产物内联 `<script>` / `<style>` 为 0 |
| PWA | 构建期生成带内容哈希的 Service Worker；导航网络优先、离线回退；清单使用相对 `start_url` / `scope`                                   |
| 兼容  | 支持 GitHub Pages 子路径部署（`VITE_BASE`），默认根路径部署（Cloudflare Pages 等）                                        |

## 常见问题

### 1. 这是「真随机」吗？

不是 TRNG（硬件真随机）。环境熵模式使用浏览器 CSPRNG，并混入触摸、指针、按压时长与高精度时序等环境采样，再经 SHA-256 派生与拒绝采样得到无偏的三数。它的目标是让取数不可预测且分布均匀，而不是宣称物理随机。规则落宫本身是确定运算。

可选的「设备传感器噪声采样（实验）」同样只是环境采样的一路：它取的是本机摄像头暗场/微光帧间差分的最低位，受遮光程度、ISP 降噪与自动增益影响很大，自检不通过即不参与。它不改变「不是 TRNG」的口径，也不提供任何熵值评分。

### 2. 闰月和 23:00 换日怎么处理？

闰月按「同月」处理（规则包 `leapMonth: "same-month"`）。换日口径可选：默认 00:00 午夜换日，也可切换为 23:00 子初换日；切换会影响农历日期与时间起课结果，不影响已保存的历史记录。相关边界均有测试覆盖。

### 3. 有后端吗？我的数据会被上传吗？断网能用吗？

没有后端。应用不发送任何数据到服务器，历史记录只存在当前浏览器的 IndexedDB 中，清理站点数据会丢失，可导出 JSON 备份或迁移。首次在线打开后，Service Worker 会缓存应用外壳与静态资源，之后断网仍可打开并起课；SW 仅在 HTTPS 或 localhost 下生效。

开启「设备传感器噪声采样（实验）」后仍保持零外网：摄像头帧只在内存中做帧间差分，既不写入存储也不发起任何请求；`connect-src 'self'` 未放宽，也不接入任何联网随机数服务。

### 4. 规则包核验状态如何确认？

当前默认版本为 **RenJing Xiaoliu v1.1 · 项目作者核验版**（`xiaoliu-v1.1`），九神体系 **RenJing Jiushin v1 · 项目作者核验版**（`jiushen-v1`）亦已签字放行，二者 `verified` 均为 `true`；底稿分别见 `docs/rulepack-xiaoliu-v1.1.md` 与 [docs/rulepack-jiushen-v1.md](docs/rulepack-jiushen-v1.md)，v1.0 历史包底稿见 `docs/rulepack-xiaoliu-v1.md`。`npm run build`（包括直接执行 `npx vite build`）都会在 `buildStart` 校验 `ALL_RULE_PACKS` 中全部三个内置包：结构合法、缺一不可、且全部已核验才产出发布包；任一包退回 `verified: false` 或从注册中缺失，正式构建立即失败。`dist/build-info.json` 供 CI 断言；只有显式设置 `VITE_ALLOW_UNVERIFIED_RULES=1` 的 `npm run build:preview` 可放行未核验包，产物不得发布。该定名表示工程与作者审阅通过，不宣称已完成古籍逐页校勘；版本冻结与传本异文说明见 [规则溯源与版本规范](docs/rule-provenance-and-versioning.md)。

### 5. GitHub Pages 上为什么没有严格 CSP 响应头？

GitHub Pages 不支持 `_headers` 响应头，因此正式构建会在 `index.html` 注入页面级 `<meta http-equiv="Content-Security-Policy">`，在 GitHub Pages 上也执行 `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`。meta 形式不支持 `frame-ancestors`，该指令已从 meta 中剔除但保留在 `public/_headers` 中给 Cloudflare Pages 使用；判笺 PNG/JSON 导出通过对象 URL 下载，不加载 `blob:` 资源，因此无需放行 `blob:`。页面仍保持零内联 `<script>` / `<style>`，构建扫描为零；`public/_headers` 未做任何改动。

## 本地开发与验证

要求 Node.js ≥ 20.19。

```bash
npm ci
npm run dev            # 开发服务器
npm run typecheck      # vue-tsc --noEmit
npm run lint           # ESLint
npm test               # Vitest 全量单测：28 个文件 / 238 项（含简繁/主题切换、构建闸门、SW 与摄像头取噪测试）
npm run build          # 正式构建；buildStart 规则包闸门校验通过后放行
npm run build:preview  # 预览构建；仅此显式环境变量可放行未核验规则包，产物不得发布
npm run gen:locale     # 源文案变更后重新生成简繁映射表
npm run shots          # 重新生成 README 四张展示截图（需先启动预览服务）
```

对构建产物做严格 CSP 烟测（按 `dist/_headers` 下发安全响应头）：

```bash
node scripts/serve-csp.mjs 4173
```

对构建产物做 Playwright 浏览器烟测（严格 CSP 零违规、离线重载起课、SW 更新接管）：

```bash
npx playwright install chromium   # 首次安装浏览器
npm run smoke
```

子路径构建（例如 GitHub Pages 项目页）：

```bash
VITE_BASE=/renjing-xlr/ npm run build
```

`normalizeBase` 同时接受 `renjing-xlr/` 与 `/renjing-xlr/`，两种情况输出的 `index.html` 资源 base 与 `sw.js` 中的 `PRECACHE` / `BASE` 都以 `/` 开头并指向 `/renjing-xlr/`。Windows Git Bash 下若传带前导斜杠的值，请加 `MSYS_NO_PATHCONV=1` 防止 MSYS 把 `/renjing-xlr/` 改写成磁盘路径；或直接写成 `VITE_BASE=renjing-xlr/`。

规范的 canonical 与 `og:url` 默认值为 `https://peteliao.github.io/renjing-xlr/`，可通过 `VITE_SITE_URL=https://example.com/path/` 在构建时覆盖（自动补尾部斜杠）；`og:image` 等非 URL 元信息不随该变量变化。

Windows 下请在**大写盘符**路径（如 `C:\Users\<你>\renjing-xlr`）运行 npm 脚本；小写盘符的 Git Bash 路径会触发 Vitest #11872 的双 ESM 运行时问题。

## 部署

`.github/workflows/deploy-pages.yml` 在推送到 `main` 或手动触发时执行：安装依赖 → 类型检查 → ESLint → 测试 → 正式构建（Vite `buildStart` 内含规则包闸门）→ 断言 `dist/build-info.json` 的 `verified` 状态 → 通过固定到 commit SHA 的官方 Actions 发布到 GitHub Pages。第三方 Action 均固定 SHA，工作流权限按任务最小化。

工作流会根据仓库名自动设置子路径：普通仓库为 `/<repo>/`，`<user>.github.io` 仓库为 `/`。因此无需在代码里写死 GitHub Pages 地址。

- GitHub Pages 忽略 `public/_headers`，但正式构建注入的页面级 CSP meta 仍生效（见 FAQ 5）。
- 部署到 Cloudflare Pages 等支持 `_headers` 的平台时，`public/_headers` 会随构建产物继续生效，包含 meta 不支持的 `frame-ancestors`。
- `public/robots.txt` 与 `public/sitemap.xml` 已指向正式地址；更换域名时请同步设置 `VITE_SITE_URL` 并更新这两份文件。

## 项目结构

```text
src/
  core/entropy/     环境采样、熵报告与 CSPRNG 混合
  core/random/      字节流、哈希混合、拒绝采样、ID
  core/calendar/    农历、时辰、换日口径
  core/divination/  宫位、生克、规则包类型与推演算法
  core/service/     起课编排与记录生成
  storage/          IndexedDB 历史、导入字段校验
  ui/               手势路径、按压判定、简繁文案与展示逻辑
  components/       Vue 组件（掌诀、批封、历史、说明）
  styles/           全局样式与设计变量
public/             manifest、图标、robots、sitemap、_headers、web-app.json、llms.txt（SEO/GEO）
rulepacks/          xiaoliu-v1.ts（只读历史包）、xiaoliu-v1.1.ts（默认）、jiushen-v1.ts（九神九宫）
scripts/            规则包门禁、构建/SW 插件、简繁词表、截图生成、CSP 静态服务
tests/              覆盖构建、熵、随机、日历、规则、存储、UI
.github/workflows/  GitHub Pages 部署
docs/screenshots/   README 截图
```

## 免责声明

本项目用于传统文化学习与娱乐参考，不构成医疗、投资、法律、婚恋或其他现实决策依据。请勿将起课结果作为重大决定的唯一依据；涉及健康、财产与法律问题，请咨询相应专业人士。

## 许可证

[MIT](LICENSE) © 2026 RenJing contributors

---

**建议的 GitHub About 与 Topics**

- Description：`纯前端、零后端的小六壬环境熵起课 PWA：环境熵/时间/手动三种起课，严格 CSP，离线历史。`
- Topics：`xiaoliuren` `divination` `vue3` `typescript` `pwa` `vite` `offline-first` `csp` `lunar-calendar`
