import { computed, ref, watch, type ComputedRef, type Ref } from "vue";

export type ThemePreference = "auto" | "light" | "dark";
export type Theme = "light" | "dark";

const STORAGE_KEY = "renjing.theme";
const order: readonly ThemePreference[] = ["auto", "light", "dark"];

const media =
  typeof window === "undefined" || !window.matchMedia
    ? undefined
    : window.matchMedia("(prefers-color-scheme: dark)");
const systemDark = ref(media?.matches ?? false);

function readPreference(): ThemePreference {
  if (typeof localStorage === "undefined") return "auto";
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" || value === "auto" ? value : "auto";
  } catch {
    return "auto";
  }
}

/** 供设置页与顶栏按钮共用的主题偏好。 */
export const themePreference: Ref<ThemePreference> = ref(readPreference());

export const theme: ComputedRef<Theme> = computed(() =>
  themePreference.value === "auto" ? (systemDark.value ? "dark" : "light") : themePreference.value,
);

export function setThemePreference(value: ThemePreference): void {
  themePreference.value = value;
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // 隐私模式下忽略持久化失败，本次会话仍生效
  }
}

/** 顶栏按钮按 自动 → 浅色 → 深色 → 自动 循环。 */
export function cycleTheme(): void {
  const index = order.indexOf(themePreference.value);
  setThemePreference(order[(index + 1) % order.length]);
}

/** 应用启动时调用：跟随系统偏好并同步 html/data-theme 与 meta theme-color。 */
export function initTheme(): void {
  media?.addEventListener?.("change", (event) => {
    systemDark.value = event.matches;
  });

  watch(
    theme,
    (value) => {
      document.documentElement.dataset.theme = value;
      document.documentElement.style.colorScheme = value;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", value === "dark" ? "#0e1312" : "#1f5c55");
    },
    { immediate: true },
  );
}
