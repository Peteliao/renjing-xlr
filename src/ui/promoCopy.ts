/** 推广海报的人工精校简繁文案，避免机器转换错字。 */
export type PromoLang = "zh-CN" | "zh-TW";
export type PromoThemeMode = "light" | "dark";
export type PromoSetId = "systems" | "seal" | "privacy";

export interface PromoCardCopy {
  readonly title: string;
  readonly body: string;
}

export interface PromoCopy {
  readonly title: string;
  readonly subtitle: string;
  readonly cards: readonly [PromoCardCopy, PromoCardCopy, PromoCardCopy];
  readonly footer: string;
  readonly share: string;
}

export const PROMO_SET_IDS: readonly PromoSetId[] = ["systems", "seal", "privacy"];

export const PROMO_SET_LABELS: Readonly<Record<PromoLang, Readonly<Record<PromoSetId, string>>>> = {
  "zh-CN": {
    systems: "双体系掌诀",
    seal: "展笺见批",
    privacy: "隐私与离线",
  },
  "zh-TW": {
    systems: "雙體系掌訣",
    seal: "展箋見批",
    privacy: "隱私與離線",
  },
};

export const PROMO_THEME_LABELS: Readonly<Record<PromoLang, Readonly<Record<PromoThemeMode, string>>>> = {
  "zh-CN": { light: "宣纸浅色", dark: "玄青深色" },
  "zh-TW": { light: "宣紙淺色", dark: "玄青深色" },
};

export const PROMO_LANG_LABELS: Readonly<Record<PromoLang, string>> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
};

export const PROMO_THEME_MODE_LABELS: Readonly<Record<PromoLang, Record<"auto" | PromoThemeMode, string>>> = {
  "zh-CN": { auto: "跟随系统", light: "宣纸浅色", dark: "玄青深色" },
  "zh-TW": { auto: "跟隨系統", light: "宣紙淺色", dark: "玄青深色" },
};

export const PROMO_UI: Readonly<
  Record<
    PromoLang,
    {
      readonly title: string;
      readonly lead: string;
      readonly setLabel: string;
      readonly themeLabel: string;
      readonly langLabel: string;
      readonly themeModeLabel: string;
      readonly urlLabel: string;
      readonly urlHint: string;
      readonly resetUrl: string;
      readonly copy: string;
      readonly download: string;
      readonly share: string;
      readonly copied: string;
      readonly copyFailed: string;
      readonly downloaded: string;
      readonly canvasFailed: string;
      readonly shareFailed: string;
      readonly shareNotice: string;
      readonly disclaimer: string;
      readonly preview: string;
      readonly open: string;
      readonly close: string;
      readonly entryTitle: string;
      readonly entryLead: string;
    }
  >
> = {
  "zh-CN": {
    title: "推广与分享海报",
    lead: "选择功能主题、配色与语言，实时生成高清竖版海报和配套文案。全部在本地绘制，不联网、不上传。",
    setLabel: "海报主题",
    themeLabel: "海报配色",
    langLabel: "海报语言",
    themeModeLabel: "配色模式",
    urlLabel: "推广网址",
    urlHint: "本地调试默认使用正式网址，可临时微调。",
    resetUrl: "重置为正式网址",
    copy: "一键复制文案",
    download: "下载海报 PNG",
    share: "系统分享",
    copied: "推广文案已复制",
    copyFailed: "复制失败，请手动选择文本",
    downloaded: "海报 PNG 已保存",
    canvasFailed: "当前浏览器无法绘制海报",
    shareFailed: "系统分享未完成，可下载海报 PNG",
    shareNotice: "正在调起系统分享…",
    disclaimer: "传统文化娱乐参考，不构成医疗、投资、法律等决策依据。",
    preview: "海报预览",
    open: "打开推广工作台",
    close: "收起推广工作台",
    entryTitle: "分享壬境给朋友",
    entryLead: "生成双体系掌诀、展笺见批、隐私离线三套海报，一键复制文案或保存高清 PNG。",
  },
  "zh-TW": {
    title: "推廣與分享海報",
    lead: "選擇功能主題、配色與語言，即時生成高清直版海報與配套文案。全部在本機繪製，不聯網、不上傳。",
    setLabel: "海報主題",
    themeLabel: "海報配色",
    langLabel: "海報語言",
    themeModeLabel: "配色模式",
    urlLabel: "推廣網址",
    urlHint: "本機偵錯預設使用正式網址，可暫時微調。",
    resetUrl: "重設為正式網址",
    copy: "一鍵複製文案",
    download: "下載海報 PNG",
    share: "系統分享",
    copied: "推廣文案已複製",
    copyFailed: "複製失敗，請手動選擇文字",
    downloaded: "海報 PNG 已儲存",
    canvasFailed: "當前瀏覽器無法繪製海報",
    shareFailed: "系統分享未完成，可下載海報 PNG",
    shareNotice: "正在啟動系統分享…",
    disclaimer: "傳統文化娛樂參考，不構成醫療、投資、法律等決策依據。",
    preview: "海報預覽",
    open: "開啟推廣工作台",
    close: "收起推廣工作台",
    entryTitle: "分享壬境給朋友",
    entryLead: "產生雙體系掌訣、展箋見批、隱私離線三套海報，一鍵複製文案或儲存高清 PNG。",
  },
};

export const PROMO_COPY: Readonly<Record<PromoLang, Readonly<Record<PromoSetId, PromoCopy>>>> = {
  "zh-CN": {
    systems: {
      title: "遇事不决，起一课",
      subtitle: "左手掌诀双体系 · 随时随地指间推演",
      cards: [
        {
          title: "六神 × 九神双体系",
          body: "传统六神（大安至空亡）与九神九宫（增补病符、桃花、天德）一键切换",
        },
        {
          title: "三路起课自由选",
          body: "精准农历时间起课、环境熵报数起课、手动报三数自由选择",
        },
        {
          title: "掐指路径动态演示",
          body: "还原每一步顺数落宫，直观看到初境、过程与归宿",
        },
      ],
      footer: "扫码即用 · 掌上小六壬",
      share:
        "遇事不决，起一课。推荐一个好用的纯前端小六壬工具「壬境 RenJing」：支持「传统六神」与「九神九宫（含病符・桃花・天德）」双体系切换，提供农历时间起课、环境熵报数、手动报数三种方式，还会用左手掌动画逐格演示掐指推演路径。打开网页即可使用，无需下载安装：{{URL}}（仅供传统文化娱乐参考）",
    },
    seal: {
      title: "三才定脉，展笺见批",
      subtitle: "不止算出宫名，更看懂前因后果与五行生克",
      cards: [
        {
          title: "三才串联脉络",
          body: "区分月宫初境、日宫过程、时宫归宿，完整呈现走势变化",
        },
        {
          title: "日加时全套合批",
          body: "六神 36 组、九神 81 组独立合批，结合五行生克深度解读",
        },
        {
          title: "五维参考与趣味附参",
          body: "覆盖谋事、财物、感情、出行、身心，兼顾寻物与气象意象",
        },
      ],
      footer: "扫码展笺 · 看清每一课的来龙去脉",
      share:
        "算小六壬只看最后一个宫名怎么够？试试「壬境」的「展笺见批」功能：把三数落点拆成初境、过程、归宿三才脉络，结合五行生克呈现六神 36 组 / 九神 81 组日加时合批，还有谋事、财物、感情、出行、身心五维参考与寻物附参。支持一键生成无隐私分享判笺，直达体验：{{URL}}（传统文化娱乐参考）",
    },
    privacy: {
      title: "以时为基，以境为引",
      subtitle: "纯前端 · 离线可用 · 数据只留在本机",
      cards: [
        {
          title: "环境样本参与起课",
          body: "密码学随机数（CSPRNG）结合触摸与计时抖动，同一时辰也可不同课",
        },
        {
          title: "精确历法与换日口径",
          body: "支持农历闰月标识及 00:00 / 23:00 子初换日切换，结果可复算",
        },
        {
          title: "零服务器本地档案",
          body: "不上传问题与行为数据，支持 PWA 离线运行与 JSON 备份检验",
        },
      ],
      footer: "扫码即用 · 纯净免登录开源起课工具",
      share:
        "想要一个干净、不联网收集隐私的小六壬工具？「壬境 RenJing」采用纯前端静态架构，无后端服务器、不上传所问之事与行为数据，支持添加到手机桌面 PWA 离线起课。结合浏览器密码学随机数与当下交互采样（透明展示各采样源状态），历史档案支持搜索筛选与校验证明导入导出。在线体验：{{URL}}（传统文化娱乐参考）",
    },
  },
  "zh-TW": {
    systems: {
      title: "遇事不決，起一課",
      subtitle: "左手掌訣雙體系 · 隨時隨地指間推演",
      cards: [
        {
          title: "六神 × 九神雙體系",
          body: "傳統六神（大安至空亡）與九神九宮（增補病符、桃花、天德）一鍵切換",
        },
        {
          title: "三路起課自由選",
          body: "精準農曆時間起課、環境熵報數起課、手動報三數自由選擇",
        },
        {
          title: "掐指路徑動態演示",
          body: "還原每一步順數落宮，直觀看到初境、過程與歸宿",
        },
      ],
      footer: "掃碼即用 · 掌上小六壬",
      share:
        "遇事不決，起一課。推薦一個好用的純前端小六壬工具「壬境 RenJing」：支援「傳統六神」與「九神九宮（含病符・桃花・天德）」雙體系切換，提供農曆時間起課、環境熵報數、手動報數三種方式，還會以左手掌動畫逐格演示掐指推演路徑。打開網頁即可使用，無需下載安裝：{{URL}}（僅供傳統文化娛樂參考）",
    },
    seal: {
      title: "三才定脈，展箋見批",
      subtitle: "不止算出宮名，更看懂前因後果與五行生剋",
      cards: [
        {
          title: "三才串聯脈絡",
          body: "區分月宮初境、日宮過程、時宮歸宿，完整呈現走勢變化",
        },
        {
          title: "日加時全套合批",
          body: "六神 36 組、九神 81 組獨立合批，結合五行生剋深度解讀",
        },
        {
          title: "五維參考與趣味附參",
          body: "涵蓋謀事、財物、感情、出行、身心，兼顧尋物與氣象意象",
        },
      ],
      footer: "掃碼展箋 · 看清每一課的來龍去脈",
      share:
        "算小六壬只看最後一個宮名怎麼夠？試試「壬境」的「展箋見批」功能：把三數落點拆成初境、過程、歸宿三才脈絡，結合五行生剋呈現六神 36 組 / 九神 81 組日加時合批，還有謀事、財物、感情、出行、身心五維參考與尋物附參。支援一鍵產生無隱私分享判箋，直達體驗：{{URL}}（傳統文化娛樂參考）",
    },
    privacy: {
      title: "以時為基，以境為引",
      subtitle: "純前端 · 離線可用 · 資料只留在本機",
      cards: [
        {
          title: "環境樣本參與起課",
          body: "密碼學隨機數（CSPRNG）結合觸控與計時抖動，同一時辰也可不同課",
        },
        {
          title: "精確曆法與換日口徑",
          body: "支援農曆閏月標記及 00:00 / 23:00 子初換日切換，結果可複算",
        },
        {
          title: "零伺服器本地檔案",
          body: "不上傳問題與行為資料，支援 PWA 離線運行與 JSON 備份校驗",
        },
      ],
      footer: "掃碼即用 · 純淨免登入開源起課工具",
      share:
        "想要一個乾淨、不聯網收集隱私的小六壬工具？「壬境 RenJing」採用純前端靜態架構，無後端伺服器、不上傳所問之事與行為資料，支援加到手機桌面 PWA 離線起課。結合瀏覽器密碼學隨機數與當下互動採樣（透明展示各採樣源狀態），歷史檔案支援搜尋篩選與校驗匯入匯出。線上體驗：{{URL}}（傳統文化娛樂參考）",
    },
  },
};

/** 把文案中的 {{URL}} 占位符替换为实际推广网址。 */
export function renderPromoShare(lang: PromoLang, set: PromoSetId, url: string): string {
  return PROMO_COPY[lang][set].share.replaceAll("{{URL}}", url);
}

/** 本地/局域网调试时回落到正式线上网址，线上访问则用当前站点根路径。 */
export function defaultPromoUrl(): string {
  const configured =
    typeof __PROMO_SITE_URL__ === "string" && __PROMO_SITE_URL__.length > 0
      ? __PROMO_SITE_URL__
      : "https://peteliao.github.io/renjing-xlr/";
  if (typeof location === "undefined") return configured;
  const local = ["localhost", "127.0.0.1", "::1"].includes(location.hostname) || location.protocol === "file:";
  if (!local && (location.protocol === "https:" || location.protocol === "http:")) {
    const base = import.meta.env.BASE_URL || "/";
    return `${location.origin}${base === "/" ? "/" : base}`;
  }
  return configured;
}
