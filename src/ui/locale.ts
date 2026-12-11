import { computed, ref, watch, type ComputedRef, type Ref } from "vue";
import localeMap from "./locale-map.json";

export type LocalePreference = "auto" | "zh-CN" | "zh-TW";
export type Locale = "zh-CN" | "zh-TW";

const STORAGE_KEY = "renjing.locale";
const phrases = localeMap.phrases as Record<string, string>;
const chars = localeMap.chars as Record<string, string>;
const phraseLengths = [...new Set(Object.keys(phrases).map((key) => key.length))].sort((a, b) => b - a);
const conversionCache = new Map<string, string>();

/** 最长词组优先，未收录的字再逐字回退；词表由 scripts/gen-locale-map.mjs 构建期生成。 */
function toTraditional(text: string): string {
  const cached = conversionCache.get(text);
  if (cached !== undefined) return cached;
  let result = "";
  for (let index = 0; index < text.length; ) {
    const matched = phraseLengths.find((length) => phrases[text.slice(index, index + length)] !== undefined);
    if (matched !== undefined) {
      const part = text.slice(index, index + matched);
      result += phrases[part];
      index += part.length;
      continue;
    }
    const char = text[index];
    result += chars[char] ?? char;
    index += 1;
  }
  conversionCache.set(text, result);
  return result;
}

/** 按浏览器语言列表判定简/繁；zh-TW / zh-HK / zh-MO / zh-Hant 走繁体。 */
export function detectLocale(languages: readonly string[] = []): Locale {
  const list = languages.length
    ? languages
    : typeof navigator === "undefined"
      ? []
      : navigator.languages?.length
        ? [...navigator.languages]
        : [navigator.language ?? ""];

  for (const raw of list) {
    const tag = raw.toLowerCase().replaceAll("_", "-");
    if (!tag.startsWith("zh")) continue;
    const parts = tag.split("-");
    const region = parts[1] ?? "";
    if (region === "tw" || region === "hk" || region === "mo" || region === "hant") return "zh-TW";
    return "zh-CN";
  }
  return "zh-CN";
}

function readPreference(): LocalePreference {
  if (typeof localStorage === "undefined") return "auto";
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "zh-CN" || value === "zh-TW" || value === "auto" ? value : "auto";
  } catch {
    return "auto";
  }
}

const preference: Ref<LocalePreference> = ref(readPreference());
/** 供设置页双向绑定的语言偏好（自动 / 简体 / 繁體）。 */
export const localePreference: Ref<LocalePreference> = preference;
const browserLanguages = ref<readonly string[]>([]);

export const locale: ComputedRef<Locale> = computed(() =>
  preference.value === "auto" ? detectLocale(browserLanguages.value) : preference.value,
);

/** 所有展示文案的统一出口；渲染期读取 locale，切换语言会触发组件重绘。 */
export function t(text: string): string {
  return locale.value === "zh-TW" ? toTraditional(text) : text;
}

export function setLocalePreference(value: LocalePreference): void {
  preference.value = value;
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // 隐私模式下忽略持久化失败，本次会话仍生效
  }
}

/** 应用启动时调用：读取浏览器语言并同步 html lang 与标题。 */
export function initLocale(): void {
  if (typeof navigator === "undefined") return;
  browserLanguages.value = navigator.languages?.length ? [...navigator.languages] : [navigator.language ?? ""];
  const originalTitle = document.title;
  watch(
    locale,
    (value) => {
      document.documentElement.lang = value === "zh-TW" ? "zh-Hant" : "zh-CN";
      document.title = t(originalTitle);
    },
    { immediate: true },
  );
}
