import { ref, type Ref } from "vue";

const STORAGE_KEY = "renjing.cameraNoise";

function readPreference(): boolean {
  if (typeof localStorage === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

/** 实验开关：默认关闭，只有用户主动拨开并完成预授权后才允许起课触碰摄像头。 */
export const cameraNoiseEnabled: Ref<boolean> = ref(readPreference());

export function setCameraNoiseEnabled(value: boolean): void {
  cameraNoiseEnabled.value = value;
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, value ? "on" : "off");
  } catch {
    // 隐私模式下忽略持久化失败，本次会话仍生效
  }
}
