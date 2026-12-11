/// <reference types="vite/client" />

/** 由 Vite define 注入，取 package.json 的 version，与 ruleId 分开维护。 */
declare const __APP_VERSION__: string;
/** 由 Vite 注入的正式站点地址，用于推广海报二维码与文案兜底。 */
declare const __PROMO_SITE_URL__: string;
