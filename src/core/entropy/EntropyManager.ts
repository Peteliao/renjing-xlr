import { CryptoProvider } from "./CryptoProvider";
import { abortError } from "./errors";
import type { CollectOptions, CollectResult, EntropyProvider, ProviderReport } from "./types";

/** 采集窗口的唯一默认值；服务层不得再写死 1500。 */
export const DEFAULT_COLLECT_TIMEOUT_MS = 1500;
const MIN_USED_BYTES = 16;

type Outcome =
  | { kind: "bytes"; bytes: Uint8Array }
  | { kind: "error"; error: unknown }
  | { kind: "unavailable" }
  | { kind: "timeout" };

export interface EntropyManagerOptions {
  crypto?: EntropyProvider;
  /** 辅助源可在每次采集时重新给出：开关关闭时不构造摄像头源，全程不触碰摄像头 API。 */
  auxiliary?: readonly EntropyProvider[] | (() => readonly EntropyProvider[]);
}

function isUsed(bytes: Uint8Array): boolean {
  return bytes.length >= MIN_USED_BYTES && bytes.some((b) => b !== bytes[0]);
}

/** 原因文本只作为展示与审计字段：去控制字符、trim、限长，空值统一兜底。 */
export function describe(error: unknown): string {
  let raw: string;
  try {
    raw = error instanceof Error ? error.message : String(error);
  } catch {
    return "error";
  }
  // eslint-disable-next-line no-control-regex -- 目的就是清洗控制字符
  const clean = raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim().slice(0, 200);
  return clean || "error";
}

/**
 * 区分两类中止信号：
 * ① 外部取消（opts.signal）——抛出 AbortError，整体终止本次起课；
 * ② 内部超时或单路拒绝——只中止未完成的辅助源，已收集样本仍参与混合。
 * 内部联动用手写 AbortController，兼容 iOS < 17.4 无 AbortSignal.any 的环境。
 */
export class EntropyManager {
  private readonly crypto: EntropyProvider;
  private readonly auxiliary: () => readonly EntropyProvider[];

  constructor(options: EntropyManagerOptions = {}) {
    this.crypto = options.crypto ?? new CryptoProvider();
    const auxiliary = options.auxiliary ?? [];
    this.auxiliary = typeof auxiliary === "function" ? auxiliary : () => auxiliary;
  }

  async collect(opts: CollectOptions = {}): Promise<CollectResult> {
    const external = opts.signal;
    if (external?.aborted) throw abortError();

    const csprng = await this.crypto.collect(external ?? new AbortController().signal);
    if (external?.aborted) throw abortError();

    const auxiliary = this.auxiliary();
    const timeoutMs = opts.timeoutMs ?? DEFAULT_COLLECT_TIMEOUT_MS;
    const internal = new AbortController();
    let releaseGate = (): void => {};
    const gate = new Promise<Outcome>((resolve, reject) => {
      const onExternal = (): void => {
        internal.abort();
        reject(abortError());
      };
      if (external) {
        if (external.aborted) {
          internal.abort();
          reject(abortError());
          return;
        }
        external.addEventListener("abort", onExternal, { once: true });
      }
      const timer = setTimeout(() => {
        internal.abort();
        resolve({ kind: "timeout" });
      }, timeoutMs);
      releaseGate = () => {
        clearTimeout(timer);
        external?.removeEventListener("abort", onExternal);
      };
    });
    gate.catch(() => {});

    let outcomes: Outcome[];
    try {
      outcomes = await Promise.all(
        auxiliary.map((provider) => this.runProvider(provider, internal.signal, gate)),
      );
    } finally {
      releaseGate();
    }

    if (external?.aborted) throw abortError();

    const providers: ProviderReport[] = [
      { name: this.crypto.name, status: "used", bytes: csprng.length },
    ];
    const used: { name: string; bytes: Uint8Array }[] = [];

    auxiliary.forEach((provider, index) => {
      const outcome = outcomes[index];
      switch (outcome.kind) {
        case "unavailable":
          providers.push({ name: provider.name, status: "skipped", bytes: 0, reason: "unavailable" });
          break;
        case "timeout":
          providers.push({ name: provider.name, status: "failed", bytes: 0, reason: "timeout" });
          break;
        case "error":
          providers.push({
            name: provider.name,
            status: "failed",
            bytes: 0,
            reason: describe(outcome.error),
          });
          break;
        case "bytes": {
          const { bytes } = outcome;
          if (isUsed(bytes)) {
            used.push({ name: provider.name, bytes });
            providers.push({ name: provider.name, status: "used", bytes: bytes.length });
          } else {
            providers.push({
              name: provider.name,
              status: "skipped",
              bytes: bytes.length,
              reason: bytes.length < MIN_USED_BYTES ? "insufficient bytes" : "constant bytes",
            });
          }
          break;
        }
      }
    });

    return { csprng, used, report: { providers, fallback: used.length === 0 } };
  }

  private async runProvider(
    provider: EntropyProvider,
    signal: AbortSignal,
    gate: Promise<Outcome>,
  ): Promise<Outcome> {
    if (!provider.available()) return { kind: "unavailable" };

    let started: Promise<Outcome>;
    try {
      started = Promise.resolve(provider.collect(signal)).then(
        (bytes) => ({ kind: "bytes", bytes }) as Outcome,
        (error: unknown) => ({ kind: "error", error }) as Outcome,
      );
    } catch (error) {
      started = Promise.resolve({ kind: "error", error } as Outcome);
    }
    // Promise.race 兜底：异常 Provider 卡死时不会拖住整个采集窗口
    return Promise.race([started, gate]);
  }
}
