import { createApp } from "vue";
import App from "./App.vue";
import "./styles/main.css";

createApp(App).mount("#app");

// PWA 离线：仅在安全上下文注册；局域网 HTTP 真机调试自动跳过，不抛未捕获异常。
if (window.isSecureContext && "serviceWorker" in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
    // 注册失败不影响起课
  });
}
