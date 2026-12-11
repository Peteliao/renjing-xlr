import { abortError } from "./errors";
import type { EntropyProvider } from "./types";

const ROUNDS = 12;

/**
 * 通过 12 次异步让出记录调度抖动，总耗时约 50ms。
 * 选用 setTimeout(0)（嵌套后被钳到约 4ms）而非 MessageChannel：
 * 后者单次让出常低于 performance.now() 的精度钳位，会退化成全零字节。
 */
export class PerformanceProvider implements EntropyProvider {
  readonly name = "performance";

  available(): boolean {
    return typeof performance !== "undefined" && typeof performance.now === "function";
  }

  async collect(signal: AbortSignal): Promise<Uint8Array> {
    const out = new Uint8Array(ROUNDS * 4);
    const view = new DataView(out.buffer);
    let prev = performance.now();
    for (let i = 0; i < ROUNDS; i++) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
      if (signal.aborted) throw abortError();
      const now = performance.now();
      const delta = Math.max(0, Math.round((now - prev) * 1000));
      view.setUint32(i * 4, delta >>> 0, true);
      prev = now;
    }
    return out;
  }
}
