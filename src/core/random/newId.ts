let idSeq = 0;

/** 替代仅限安全上下文的 crypto.randomUUID()；无 crypto 时退化为非随机 ID，仅用于去重。 */
export function newId(): string {
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
    return `t-${Date.now().toString(36)}-${(idSeq++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
