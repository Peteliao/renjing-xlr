import { createApp } from "vue";
import App from "./App.vue";
import { initLocale } from "./ui/locale";
import { initTheme } from "./ui/theme";
import "./styles/main.css";

initLocale();
initTheme();
createApp(App).mount("#app");

// 预加载失败多数来自「页面已更新、旧 HTML 仍引用旧哈希资源」：重载一次取新外壳。
// sessionStorage 一次性标志防止离线时无限重载；恢复在线后清除，下一次更新仍可自愈。
const PRELOAD_RELOAD_FLAG = "renjing-xlr:preload-reload";
function preloadFlag(): string | undefined {
  try {
    return sessionStorage.getItem(PRELOAD_RELOAD_FLAG) ?? undefined;
  } catch {
    return undefined;
  }
}
function setPreloadFlag(): void {
  try {
    sessionStorage.setItem(PRELOAD_RELOAD_FLAG, "1");
  } catch {
    // 隐私模式下不可用：放弃重载兜底，不影响起课
  }
}
function clearPreloadFlag(): void {
  try {
    sessionStorage.removeItem(PRELOAD_RELOAD_FLAG);
  } catch {
    // 同上
  }
}
window.addEventListener("vite:preloadError", (event: Event) => {
  event.preventDefault();
  if (preloadFlag() === "1") return;
  setPreloadFlag();
  location.reload();
});
window.addEventListener("load", () => {
  if (navigator.onLine) clearPreloadFlag();
});

// PWA 离线：仅在安全上下文注册；局域网 HTTP 真机调试自动跳过，不抛未捕获异常。
if (window.isSecureContext && "serviceWorker" in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
    // 注册失败不影响起课
  });
}
