# 壬境 RenJing · 小六壬环境起课系统

**壬境（RenJing）** 是一个纯前端、零后端的小六壬起课 PWA：把「以时为基、以境为引」落实为三种取数方式——环境熵报数、时间起课、手动报数——再按公开的小六壬规则推演六宫。所有计算在本机完成，无账号、无上传、无第三方分析，断网也能继续起课与查看历史。

> **在线正式版：<https://peteliao.github.io/renjing-xlr/>**
> 
> 当前为 **已核验正式版**，版本定性为 **RenJing Xiaoliu v1.0 · 项目作者核验版**：规则包已完成终审（`verified: true`），底稿见 `docs/rulepack-xiaoliu-v1.md`；发布产物由 `npm run build` 正式闸门校验通过后生成。传本异文、来源层次与版本冻结原则见 [《壬境小六壬规则溯源与版本规范》](docs/rule-provenance-and-versioning.md)。

[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![PWA](https://img.shields.io/badge/PWA-offline--ready-1f5c55)](#常见问题)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6f5e)](LICENSE)

## 截图

| 桌面端（1440 × 1000）                       | 移动端（375 × 812 首屏）                     |
| -------------------------------------- | ------------------------------------- |
| ![壬境桌面端](docs/screenshots/desktop.png) | ![壬境移动端](docs/screenshots/mobile.png) |

## 这是什么

壬境面向想认真「起一课」而不是抽一个随机签的人：它把小六壬的六宫映射、掌诀定位与取数过程完整摊开，让每一次结果都能解释、能复盘、能对照。与其说它是一个占卜页面，不如说是一套可审计的起课工具——取数环节允许随机，规则推演保持确定。

它适合三类场景：

- 想按当下时间起课，并回看农历、时辰与换日口径；
- 想用触摸、指针与时序采样生成三数，保留「此刻之境」的不可复现；
- 想手动报三个数，复现某次课或与朋友对照同一组数。

### 为什么不在落宫上再加随机偏移

小六壬的落宫由三数依次顺数决定：首数定位起点，后两数在上一步基础上继续数，最终停在六宫之一。如果在「落宫」上再叠加随机偏移，结果会同时失去术数规则的意义与可复现性——既无法解释为什么停在这一宫，也无法用同一组输入复盘。壬境因此只随机化**取数环节**（环境熵/时间/手报），推演部分严格按规则包执行，并保留每一步的中间宫位。

## 三种起课方式

| 模式            | 取数方式                                                                                         | 同刻可复现 | 适合          |
| ------------- | -------------------------------------------------------------------------------------------- | ----- | ----------- |
| **报数起课（环境熵）** | `crypto.getRandomValues` 生成的 CSPRNG 字节，混合触摸/指针轨迹、按压时长与高精度时序采样，经 SHA-256 派生后拒绝采样，得到 1–36 的三个数 | 否     | 想以当下环境与操作取数 |
| **时间起课**      | 取农历月、日与时辰（子时 = 1 … 亥时 = 12），支持 00:00 午夜换日与 23:00 子初换日两种口径                                    | 是     | 按时辰起课、对照与复盘 |
| **手动报数**      | 自报 1–999 的三个整数                                                                               | 是     | 复现、学习、与他人对照 |

三种模式最后都进入同一套落宫规则：首数定起点，后两数依次顺数，产出初、中、终三宫；批语以终宫为主，同时展示中间宫位、五维附参与 36 组日加时合批。

## 记录、导入与分享

- 历史页顶部提供关键字搜索（所问之事或宫位名），并可按起课模式与最终落宫轻量筛选，手机竖屏单手可操作。
- 导入 JSON 先做只读试算：预览「即将新增 / 重复跳过 / 拒绝」条数与拒绝原因，可先导出当前备份，确认后才单事务原子写入；导出信封新增 `appVersion` 与 `exportedAt`，旧备份仍可导入。
- 课课明细展示本地公历精确时刻、IANA 时区、农历年月日与闰月、时辰、换日口径及时间起课对照三数；导入记录若使用当前设备 `Intl` 不识别的时区，会明确标注「原时区在当前设备无法核验时间依据」，并在导入报告中计入未核验时区条数，不再静默视为完全核验。
- 结果页支持复制判笺文本、保存纯前端 Canvas PNG 或调用系统分享；默认**不包含「所问之事」**，全程无外链请求。

## 工程与安全约束

| 项目  | 实现                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------- |
| 前端栈 | Vue 3.5 + TypeScript 5.9 + Vite 8，无 UI 框架、无运行时外部资源                                                    |
| 后端  | 无。页面不发起任何第三方网络请求，无统计与埋点                                                                               |
| 取数  | Web Crypto CSPRNG + 环境采样，SHA-256 混合、拒绝采样消除取模偏差；**不是 TRNG**                                            |
| 规则  | 规则包独立为 `rulepacks/xiaoliu-v1.ts`，构建前由 `scripts/check-rulepack.mjs` 校验结构与核验状态                          |
| 农历  | `lunar-javascript`，覆盖闰月与 00:00 / 23:00 换日；含与香港天文台样本及 ICU 的交叉测试                                        |
| 历史  | IndexedDB 本地保存；默认不存所问之事；导入 JSON 走字段白名单与上限校验（5 MB / 5000 条）                                            |
| CSP | 严格 CSP：`default-src 'self'; script-src 'self'; style-src 'self'; …`；构建产物内联 `<script>` / `<style>` 为 0 |
| PWA | 构建期生成带内容哈希的 Service Worker；导航网络优先、离线回退；清单使用相对 `start_url` / `scope`                                   |
| 兼容  | 支持 GitHub Pages 子路径部署（`VITE_BASE`），默认根路径部署（Cloudflare Pages 等）                                        |

## 常见问题

### 1. 这是「真随机」吗？

不是 TRNG（硬件真随机）。环境熵模式使用浏览器 CSPRNG，并混入触摸、指针、按压时长与高精度时序等环境采样，再经 SHA-256 派生与拒绝采样得到无偏的三数。它的目标是让取数不可预测且分布均匀，而不是宣称物理随机。规则落宫本身是确定运算。

### 2. 闰月和 23:00 换日怎么处理？

闰月按「同月」处理（规则包 `leapMonth: "same-month"`）。换日口径可选：默认 00:00 午夜换日，也可切换为 23:00 子初换日；切换会影响农历日期与时间起课结果，不影响已保存的历史记录。相关边界均有测试覆盖。

### 3. 有后端吗？我的数据会被上传吗？断网能用吗？

没有后端。应用不发送任何数据到服务器，历史记录只存在当前浏览器的 IndexedDB 中，清理站点数据会丢失，可导出 JSON 备份或迁移。首次在线打开后，Service Worker 会缓存应用外壳与静态资源，之后断网仍可打开并起课；SW 仅在 HTTPS 或 localhost 下生效。

### 4. 规则包核验状态如何确认？

当前版本为 **RenJing Xiaoliu v1.0 · 项目作者核验版**：规则包已完成人工终审，`verified` 为 `true`；口径、流派取舍、原创批语与样例复算记录见 `docs/rulepack-xiaoliu-v1.md`。`npm run build` 的正式闸门会校验规则包结构与核验状态，通过后才能产出发布包，页面页脚不再出现「规则包未核验」提示。该定名表示工程与作者审阅通过，不宣称已完成古籍逐页校勘；版本冻结与传本异文说明见 [规则溯源与版本规范](docs/rule-provenance-and-versioning.md)。

### 5. GitHub Pages 上为什么没有严格 CSP 响应头？

GitHub Pages 不支持 `_headers` 文件，所以线上正式版不会收到仓库中定义的 CSP 响应头；这是托管平台的限制，不是应用内联了脚本。应用本身仍保持零内联 `<script>` / `<style>`，构建扫描为零，并可随时部署到支持 `_headers` 的 Cloudflare Pages 等平台获得完整安全响应头。

## 本地开发与验证

要求 Node.js ≥ 20.19。

```bash
npm ci
npm run dev            # 开发服务器
npm run typecheck      # vue-tsc --noEmit
npm run lint           # ESLint
npm test               # Vitest：23 个测试文件 / 185 项测试
npm run build          # 正式构建；规则包闸门校验通过后放行
```

Windows 下请从大写盘符的工作目录执行 `npm test`（例如 `C:\Users\<你>\renjing-xlr`）。Git Bash 的 `/c/...` 小写盘符会让 Node 加载两份 ESM 运行时，触发 Vitest #11872；项目已按此方式验证通过，无需额外包装脚本。

对构建产物做严格 CSP 烟测（按 `dist/_headers` 下发安全响应头）：

```bash
node scripts/serve-csp.mjs 4173
```

子路径构建（例如 GitHub Pages 项目页）：

```bash
VITE_BASE=/renjing-xlr/ npm run build
```

`normalizeBase` 同时接受 `renjing-xlr/` 与 `/renjing-xlr/`，两种情况输出的 `index.html` 资源 base 与 `sw.js` 中的 `PRECACHE` / `BASE` 都以 `/` 开头并指向 `/renjing-xlr/`。Windows Git Bash 下若传带前导斜杠的值，请加 `MSYS_NO_PATHCONV=1` 防止 MSYS 把 `/renjing-xlr/` 改写成磁盘路径；或直接写成 `VITE_BASE=renjing-xlr/`。

## 部署

`.github/workflows/deploy-pages.yml` 在推送到 `main` 或手动触发时执行：安装依赖 → 类型检查 → ESLint → 测试 → 正式构建（`npm run build` 内含规则包闸门）→ 通过官方 `actions/deploy-pages` 发布到 GitHub Pages。

工作流会根据仓库名自动设置子路径：普通仓库为 `/<repo>/`，`<user>.github.io` 仓库为 `/`。因此无需在代码里写死 GitHub Pages 地址。

- GitHub Pages 忽略 `public/_headers`，线上正式版不带严格 CSP 响应头（见 FAQ 5）。
- 部署到 Cloudflare Pages 等支持 `_headers` 的平台时，`public/_headers` 会随构建产物生效。
- `public/robots.txt` 与 `public/sitemap.xml` 已指向正式地址；更换域名时请同步更新 `index.html` 中的 canonical、Open Graph 与这两份文件。

## 项目结构

```text
src/
  core/entropy/     环境采样、熵报告与 CSPRNG 混合
  core/random/      字节流、哈希混合、拒绝采样、ID
  core/calendar/    农历、时辰、换日口径
  core/divination/  六宫规则、歌诀、规则包类型
  core/service/     起课编排与记录生成
  storage/          IndexedDB 历史、导入字段校验
  ui/               手势路径、按压判定、展示逻辑
  components/       Vue 组件（掌诀、批封、历史、说明）
  styles/           全局样式与设计变量
public/             manifest、图标、robots、sitemap、_headers
rulepacks/          可核验规则包 xiaoliu-v1.ts
scripts/            规则包门禁、图标生成、CSP 静态服务
tests/              23 个测试文件，覆盖熵、随机、日历、规则、存储、UI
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
