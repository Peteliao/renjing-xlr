# 壬境 RenJing · 小六壬環境起課系統

**壬境（RenJing）** 是一個純前端、零後端的小六壬起課 PWA：把「以時為基、以境為引」落實為三種取數方式——環境熵報數、時間起課、手動報數——再按所選體系推演傳統六神六宮或九神九宮。所有計算在本機完成，無賬號、無上傳、無第三方分析，斷網也能繼續起課與查看歷史。

> **在線正式版：<https://peteliao.github.io/renjing-xlr/>**
> 
> 當前為 **已核驗正式版**：默認規則包為 `xiaoliu-v1.1`（`verified: true`，底稿見 `docs/rulepack-xiaoliu-v1.1.md`）；九神九宮 `jiushen-v1`（`verified: true`）已由項目所有者簽字放行，可在起課頁切換，底稿見 [《九神小六壬核驗底稿》](docs/rulepack-jiushen-v1.md)；`xiaoliu-v1` 保留為只讀歷史兼容包。發佈產物由 Vite `buildStart` 內的規則包閘門統一校驗 `ALL_RULE_PACKS` 三個內置包，全部結構合法且已核驗才生成。版本演進、傳本異文與凍結原則見 [《壬境小六壬規則溯源與版本規範》](docs/rule-provenance-and-versioning.md)。

> **說明文件語言 / Documentation language**：[簡體中文 README](README.md) · [繁體中文 README](README_zh-TW.md)，兩份說明互相連結，可隨時切換查看。
>
> **頁面語言**：預設自動識別瀏覽器（`zh-TW` / `zh-HK` / `zh-MO` → 繁體），也可點頂欄「簡 / 繁」按鈕一鍵切換；設定頁另可選擇自動、簡體或繁體。切換僅影響展示，歷史記錄與規則複算不受影響。主題同樣支援自動跟隨系統與頂欄「自動 / 淺色 / 深色」手動切換。

[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vite.dev/)
[![PWA](https://img.shields.io/badge/PWA-offline--ready-1f5c55)](#常見問題)
[![License: MIT](https://img.shields.io/badge/license-MIT-2f6f5e)](LICENSE)

## 截圖

介面同時提供傳統六神與九神九宮兩套掌訣，頂欄可切簡繁與明暗主題。

**傳統六神（預設）**

| 桌面端（1440 × 1000）                       | 移動端（375 × 812 首屏）                     |
| -------------------------------------- | ------------------------------------- |
| ![壬境桌面端 · 傳統六神](docs/screenshots/desktop.png) | ![壬境移動端 · 傳統六神](docs/screenshots/mobile.png) |

**九神九宮（jiushen-v1）**

| 桌面端（手動 1·1·7 病符批封）                       | 移動端（九宮起課頁）                     |
| --------------------------------------------- | -------------------------------- |
| ![壬境桌面端 · 九神九宮](docs/screenshots/jiushen-desktop.png) | ![壬境移動端 · 九神九宮](docs/screenshots/jiushen-mobile.png) |

九神截圖展示後天八卦九宮掌位、批封眉題「坤土 · 凶 · 坤宮 · 方位西南 · 象色黃」與 81 組日加時合批；手輸 `1·1·7` 落病符，底款標註 `jiushen-v1`。完整口徑與複算樣例見 [九神核驗底稿](docs/rulepack-jiushen-v1.md)。

## 這是什麼

壬境面向想認真「起一課」而不是抽一個隨機籤的人：它把小六壬的六宮映射、掌訣定位與取數過程完整攤開，讓每一次結果都能解釋、能覆盤、能對照。與其說它是一個占卜頁面，不如說是一套可審計的起課工具——取數環節允許隨機，規則推演保持確定。

它適合三類場景：

- 想按當下時間起課，並回看農曆、時辰與換日口徑；
- 想用觸摸、指針與時序採樣生成三數，保留「此刻之境」的不可復現；
- 想手動報三個數，復現某次課或與朋友對照同一組數。

### 為什麼不在落宮上再加隨機偏移

小六壬的落宮由三數依次順數決定：首數定位起點，後兩數在上一步基礎上繼續數，最終停在六宮之一。如果在「落宮」上再疊加隨機偏移，結果會同時失去術數規則的意義與可復現性——既無法解釋為什麼停在這一宮，也無法用同一組輸入覆盤。壬境因此只隨機化**取數環節**（環境熵/時間/手報），推演部分嚴格按規則包執行，並保留每一步的中間宮位。

## 兩種掌訣體系

起課頁頂行可在「傳統六神」與「九神九宮」間緊湊切換，偏好僅存本機；切換隻影響新起的一課，已保存記錄始終按自身 `ruleId` 復算與展示。

| 體系 | 規則包 | 宮數 / 合批 | 掌位 | 核驗底稿 |
| --- | --- | --- | --- | --- |
| 傳統六神（默認） | `xiaoliu-v1.1`（`xiaoliu-v1` 為只讀歷史包） | 6 宮 / 36 組 | 左手六節外圈順時針 | `docs/rulepack-xiaoliu-v1.1.md`、`docs/rulepack-xiaoliu-v1.md` |
| 九神九宮 | `jiushen-v1` | 9 宮 / 81 組 | 後天八卦洛書九宮，鋪滿三指九節 | [docs/rulepack-jiushen-v1.md](docs/rulepack-jiushen-v1.md) |

兩種體系共用相同的三種取數方式與可復現推演：報數仍取 1–36（對 6 與 9 都無取模偏置），九神按 `mod 9` 接力。關鍵口徑差異是傳統六神留連屬水，九神按巽宮屬木；九神另有坤土病符、艮土桃花與乾金天德。歷史頁最終落宮篩選覆蓋全部九宮，批封眉題顯示八卦、方位與象色。

## 三種起課方式

| 模式            | 取數方式                                                                                         | 同刻可復現 | 適合          |
| ------------- | -------------------------------------------------------------------------------------------- | ----- | ----------- |
| **報數起課（環境熵）** | `crypto.getRandomValues` 生成的 CSPRNG 字節，混合觸摸/指針軌跡、按壓時長與高精度時序採樣（可選疊加「設備傳感器噪聲」實驗源），經 SHA-256 派生後拒絕採樣，得到 1–36 的三個數 | 否     | 想以當下環境與操作取數 |
| **時間起課**      | 取農曆月、日與時辰（子時 = 1 … 亥時 = 12），支持 00:00 午夜換日與 23:00 子初換日兩種口徑                                    | 是     | 按時辰起課、對照與覆盤 |
| **手動報數**      | 自報 1–999 的三個整數                                                                               | 是     | 復現、學習、與他人對照 |

三種模式最後都進入當前體系的落宮規則：首數定起點，後兩數依次順數，產出初、中、終三宮；批語以終宮為主，同時展示中間宮位、五維附參與對應體系的 36 組（六神）或 81 組（九神）日加時合批。

### 可選實驗：設備傳感器噪聲採樣

設置頁新增獨立開關「設備傳感器噪聲採樣（實驗）」，**默認關閉**，不聯網、不改動任何既有取數路徑：

- 撥開開關時先在用戶手勢內請求一次攝像頭授權並立刻釋放鏡頭，避免起課時才彈系統授權窗撐爆 1500ms 採集窗口；非安全上下文、無攝像頭或拒絕授權時開關自動回彈並溫和提示。
- 開啟後報數起課會連拍 9 幀，只取中心 128×128 綠通道的**同座標跨幀差分最低位**（消除傳感器固定模式偏置與畫面內容），經 SHA-256 壓成 32 字節樣本後混入；採樣結束、超時或取消時一律在 `finally` 中停掉全部軌道。離屏 `<video>` 靜音 + `playsinline`，並等 `readyState >= 2`（首幀已解碼）後才開始連拍，避免 iOS Safari 把未就緒的全黑首幀誤判成欠曝。
- 自檢門檻：平均亮度須避開死黑（≤ 2）與過曝（≥ 253）死區，並對差分比特流跑非零差分率、RCT 與 APT 健康測試；靜態重放、全黑、全白或常量差分一律判 `failed`（`underexposed` / `overexposed` / `unhealthy`），本次仍由基礎隨機數完成。
- 實拍手法：用指腹**虛掩**鏡頭並留一點微光（或對準柔和燈光 / 白牆），不要死死按嚴實——壓成全黑會因欠曝被自檢拒收。
- 圖像不展示、不保存、不上傳；`<video>` 與 `<canvas>` 均為離屏元素，幀緩存用完即清。
- 開關關閉時起課**不調用任何攝像頭 API**，熵報告與基線完全一致。

文案口徑：結果頁、批封底款與採樣明細統一寫「設備傳感器噪聲參與 / 未參與 / 未通過自檢」，不寫「物理真隨機」「TRNG 已認證」，也不顯示任何熵值分數。

## 記錄、導入與分享

- 歷史頁頂部提供關鍵字搜索（所問之事或宮位名），並可按起課模式與最終落宮輕量篩選；落宮膠囊覆蓋九神新增的病符、桃花、天德，窄屏橫滑不撐破 375px 寬度。
- 導入 JSON 先做只讀試算：預覽「即將新增 / 重複跳過 / 拒絕」條數與拒絕原因；大包裹每 200 條彙報一次進度並讓出主線程，可先導出當前備份，確認後才單事務原子寫入。導入記錄在歷史列表與詳情中輕量標註「來自導入」；導出信封帶 `appVersion`、`exportedAt` 與該來源標記，舊備份仍可導入。
- 課課明細展示本地公曆精確時刻、IANA 時區、農曆年月日與閏月、時辰、換日口徑及時間起課對照三數；導入記錄若使用當前設備 `Intl` 不識別的時區，會明確標註「原時區在當前設備無法核驗時間依據，已跳過農曆交叉核驗」，並在導入報告中計入未核驗條數；只要農曆交叉核驗無法完成（含意外格式化結果）都會標註，不再靜默視為完全核驗。
- 結果頁支持複製判箋文本、保存純前端 Canvas PNG 或調用系統分享；默認**不包含「所問之事」**，全程無外鏈請求。

## 工程與安全約束

| 項目  | 實現                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------- |
| 前端棧 | Vue 3.5 + TypeScript 5.9 + Vite 8，無 UI 框架、無運行時外部資源                                                    |
| 後端  | 無。頁面不發起任何第三方網絡請求，無統計與埋點                                                                               |
| 取數  | Web Crypto CSPRNG + 環境採樣，SHA-256 混合、拒絕採樣消除取模偏差；**不是 TRNG**                                            |
| 攝像頭 | 默認關閉的可選實驗源；離屏取幀、只算幀間差分、採完即停軌，不保存不展示不上傳圖像；`Permissions-Policy: camera=(self)` 僅放行本機 |
| 規則  | `rulepacks/xiaoliu-v1.ts` 只讀歷史包，`rulepacks/xiaoliu-v1.1.ts` 默認，`rulepacks/jiushen-v1.ts` 九神體系；Vite `buildStart` 調用 `scripts/check-rulepack.mjs` 校驗 `ALL_RULE_PACKS` 全部結構與核驗狀態 |
| 農曆  | `lunar-javascript`，覆蓋閏月與 00:00 / 23:00 換日；含與香港天文臺樣本及 ICU 的交叉測試                                        |
| 歷史  | IndexedDB 本地保存；默認不存所問之事；導入 JSON 走字段白名單與上限校驗（5 MB / 5000 條）                                            |
| CSP | 嚴格 CSP：`default-src 'self'; script-src 'self'; style-src 'self'; …`；構建產物內聯 `<script>` / `<style>` 為 0 |
| PWA | 構建期生成帶內容哈希的 Service Worker；導航網絡優先、離線回退；清單使用相對 `start_url` / `scope`                                   |
| 兼容  | 支持 GitHub Pages 子路徑部署（`VITE_BASE`），默認根路徑部署（Cloudflare Pages 等）                                        |

## 常見問題

### 1. 這是「真隨機」嗎？

不是 TRNG（硬件真隨機）。環境熵模式使用瀏覽器 CSPRNG，並混入觸摸、指針、按壓時長與高精度時序等環境採樣，再經 SHA-256 派生與拒絕採樣得到無偏的三數。它的目標是讓取數不可預測且分佈均勻，而不是宣稱物理隨機。規則落宮本身是確定運算。

可選的「設備傳感器噪聲採樣（實驗）」同樣只是環境採樣的一路：它取的是本機攝像頭暗場/微光幀間差分的最低位，受遮光程度、ISP 降噪與自動增益影響很大，自檢不通過即不參與。它不改變「不是 TRNG」的口徑，也不提供任何熵值評分。

### 2. 閏月和 23:00 換日怎麼處理？

閏月按「同月」處理（規則包 `leapMonth: "same-month"`）。換日口徑可選：默認 00:00 午夜換日，也可切換為 23:00 子初換日；切換會影響農曆日期與時間起課結果，不影響已保存的歷史記錄。相關邊界均有測試覆蓋。

### 3. 有後端嗎？我的數據會被上傳嗎？斷網能用嗎？

沒有後端。應用不發送任何數據到服務器，歷史記錄只存在當前瀏覽器的 IndexedDB 中，清理站點數據會丟失，可導出 JSON 備份或遷移。首次在線打開後，Service Worker 會緩存應用外殼與靜態資源，之後斷網仍可打開並起課；SW 僅在 HTTPS 或 localhost 下生效。

開啟「設備傳感器噪聲採樣（實驗）」後仍保持零外網：攝像頭幀只在內存中做幀間差分，既不寫入存儲也不發起任何請求；`connect-src 'self'` 未放寬，也不接入任何聯網隨機數服務。

### 4. 規則包核驗狀態如何確認？

當前默認版本為 **RenJing Xiaoliu v1.1 · 項目作者核驗版**（`xiaoliu-v1.1`），九神體系 **RenJing Jiushin v1 · 項目作者核驗版**（`jiushen-v1`）亦已簽字放行，二者 `verified` 均為 `true`；底稿分別見 `docs/rulepack-xiaoliu-v1.1.md` 與 [docs/rulepack-jiushen-v1.md](docs/rulepack-jiushen-v1.md)，v1.0 歷史包底稿見 `docs/rulepack-xiaoliu-v1.md`。`npm run build`（包括直接執行 `npx vite build`）都會在 `buildStart` 校驗 `ALL_RULE_PACKS` 中全部三個內置包：結構合法、缺一不可、且全部已核驗才產出發佈包；任一包退回 `verified: false` 或從註冊中缺失，正式構建立即失敗。`dist/build-info.json` 供 CI 斷言；只有顯式設置 `VITE_ALLOW_UNVERIFIED_RULES=1` 的 `npm run build:preview` 可放行未核驗包，產物不得發佈。該定名錶示工程與作者審閱通過，不宣稱已完成古籍逐頁校勘；版本凍結與傳本異文說明見 [規則溯源與版本規範](docs/rule-provenance-and-versioning.md)。

### 5. GitHub Pages 上為什麼沒有嚴格 CSP 響應頭？

GitHub Pages 不支持 `_headers` 響應頭，因此正式構建會在 `index.html` 注入頁面級 `<meta http-equiv="Content-Security-Policy">`，在 GitHub Pages 上也執行 `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'`。meta 形式不支持 `frame-ancestors`，該指令已從 meta 中剔除但保留在 `public/_headers` 中給 Cloudflare Pages 使用；判箋 PNG/JSON 導出通過對象 URL 下載，不加載 `blob:` 資源，因此無需放行 `blob:`。頁面仍保持零內聯 `<script>` / `<style>`，構建掃描為零；`public/_headers` 未做任何改動。

## 本地開發與驗證

要求 Node.js ≥ 20.19。

```bash
npm ci
npm run dev            # 開發服務器
npm run typecheck      # vue-tsc --noEmit
npm run lint           # ESLint
npm test               # Vitest 全量單測：28 個文件 / 238 項（含簡繁/主題切換、構建閘門、SW 與攝像頭取噪測試）
npm run build          # 正式構建；buildStart 規則包閘門校驗通過後放行
npm run build:preview  # 預覽構建；僅此顯式環境變量可放行未核驗規則包，產物不得發佈
npm run gen:locale     # 源文案變更後重新生成簡繁映射表
npm run shots          # 重新生成 README 四張展示截圖（需先啟動預覽服務）
```

對構建產物做嚴格 CSP 煙測（按 `dist/_headers` 下發安全響應頭）：

```bash
node scripts/serve-csp.mjs 4173
```

對構建產物做 Playwright 瀏覽器煙測（嚴格 CSP 零違規、離線重載起課、SW 更新接管）：

```bash
npx playwright install chromium   # 首次安裝瀏覽器
npm run smoke
```

子路徑構建（例如 GitHub Pages 項目頁）：

```bash
VITE_BASE=/renjing-xlr/ npm run build
```

`normalizeBase` 同時接受 `renjing-xlr/` 與 `/renjing-xlr/`，兩種情況輸出的 `index.html` 資源 base 與 `sw.js` 中的 `PRECACHE` / `BASE` 都以 `/` 開頭並指向 `/renjing-xlr/`。Windows Git Bash 下若傳帶前導斜槓的值，請加 `MSYS_NO_PATHCONV=1` 防止 MSYS 把 `/renjing-xlr/` 改寫成磁盤路徑；或直接寫成 `VITE_BASE=renjing-xlr/`。

規範的 canonical 與 `og:url` 默認值為 `https://peteliao.github.io/renjing-xlr/`，可通過 `VITE_SITE_URL=https://example.com/path/` 在構建時覆蓋（自動補尾部斜槓）；`og:image` 等非 URL 元信息不隨該變量變化。

Windows 下請在**大寫盤符**路徑（如 `C:\Users\<你>\renjing-xlr`）運行 npm 腳本；小寫盤符的 Git Bash 路徑會觸發 Vitest #11872 的雙 ESM 運行時問題。

## 部署

`.github/workflows/deploy-pages.yml` 在推送到 `main` 或手動觸發時執行：安裝依賴 → 類型檢查 → ESLint → 測試 → 正式構建（Vite `buildStart` 內含規則包閘門）→ 斷言 `dist/build-info.json` 的 `verified` 狀態 → 通過固定到 commit SHA 的官方 Actions 發佈到 GitHub Pages。第三方 Action 均固定 SHA，工作流權限按任務最小化。

工作流會根據倉庫名自動設置子路徑：普通倉庫為 `/<repo>/`，`<user>.github.io` 倉庫為 `/`。因此無需在代碼裡寫死 GitHub Pages 地址。

- GitHub Pages 忽略 `public/_headers`，但正式構建注入的頁面級 CSP meta 仍生效（見 FAQ 5）。
- 部署到 Cloudflare Pages 等支持 `_headers` 的平臺時，`public/_headers` 會隨構建產物繼續生效，包含 meta 不支持的 `frame-ancestors`。
- `public/robots.txt` 與 `public/sitemap.xml` 已指向正式地址；更換域名時請同步設置 `VITE_SITE_URL` 並更新這兩份文件。

## 項目結構

```text
src/
  core/entropy/     環境採樣、熵報告與 CSPRNG 混合
  core/random/      字節流、哈希混合、拒絕採樣、ID
  core/calendar/    農曆、時辰、換日口徑
  core/divination/  宮位、生克、規則包類型與推演算法
  core/service/     起課編排與記錄生成
  storage/          IndexedDB 歷史、導入字段校驗
  ui/               手勢路徑、按壓判定、簡繁文案與展示邏輯
  components/       Vue 組件（掌訣、批封、歷史、說明）
  styles/           全局樣式與設計變量
public/             manifest、圖標、robots、sitemap、_headers、web-app.json、llms.txt（SEO/GEO）
rulepacks/          xiaoliu-v1.ts（只讀歷史包）、xiaoliu-v1.1.ts（默認）、jiushen-v1.ts（九神九宮）
scripts/            規則包門禁、構建/SW 插件、簡繁詞表、截圖生成、CSP 靜態服務
tests/              覆蓋構建、熵、隨機、日曆、規則、存儲、UI
.github/workflows/  GitHub Pages 部署
docs/screenshots/   README 截圖
```

## 免責聲明

本項目用於傳統文化學習與娛樂參考，不構成醫療、投資、法律、婚戀或其他現實決策依據。請勿將起課結果作為重大決定的唯一依據；涉及健康、財產與法律問題，請諮詢相應專業人士。

## 許可證

[MIT](LICENSE) © 2026 RenJing contributors

---

**建議的 GitHub About 與 Topics**

- Description：`純前端、零後端的小六壬環境熵起課 PWA：環境熵/時間/手動三種起課，嚴格 CSP，離線歷史。`
- Topics：`xiaoliuren` `divination` `vue3` `typescript` `pwa` `vite` `offline-first` `csp` `lunar-calendar`
