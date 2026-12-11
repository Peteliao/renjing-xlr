import { CryptoUnavailableError } from "./errors";
import type { EntropyProvider } from "./types";

const BYTES = 32;

export class CryptoProvider implements EntropyProvider {
  readonly name = "crypto";

  available(): boolean {
    return typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function";
  }

  async collect(_signal: AbortSignal): Promise<Uint8Array> {
    if (!this.available()) throw new CryptoUnavailableError();
    const bytes = crypto.getRandomValues(new Uint8Array(BYTES));
    if (bytes.every((b) => b === bytes[0])) {
      throw new CryptoUnavailableError("crypto.getRandomValues 返回常量序列");
    }
    return bytes;
  }
}
