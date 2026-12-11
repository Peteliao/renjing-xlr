export type ProviderStatus = "used" | "skipped" | "failed";

export interface EntropyProvider {
  readonly name: string;
  available(): boolean;
  collect(signal: AbortSignal): Promise<Uint8Array>;
}

export interface ProviderReport {
  name: string;
  status: ProviderStatus;
  bytes: number;
  reason?: string;
}

export interface EntropyReport {
  providers: ProviderReport[];
  fallback: boolean;
}

export interface CollectOptions {
  timeoutMs?: number;
  /** 页面销毁、切后台或用户点击取消 */
  signal?: AbortSignal;
}

export interface CollectResult {
  /** 32 字节，来自 CryptoProvider */
  csprng: Uint8Array;
  /** 仅 status === "used" 的辅助源 */
  used: { name: string; bytes: Uint8Array }[];
  /** 原样写入 DivinationRecord.entropy */
  report: EntropyReport;
}
