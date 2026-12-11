import { sha256 } from "@noble/hashes/sha2.js";

const enc = new TextEncoder();

function frame(tag: string, data: Uint8Array): Uint8Array {
  const t = enc.encode(tag);
  if (t.length > 0xffff) throw new RangeError("tag too long");
  const out = new Uint8Array(6 + t.length + data.length);
  const v = new DataView(out.buffer);
  v.setUint16(0, t.length);
  out.set(t, 2);
  v.setUint32(2 + t.length, data.length);
  out.set(data, 6 + t.length);
  return out;
}

export function mix(
  anchorISO: string,
  csprng: Uint8Array,
  env: { name: string; bytes: Uint8Array }[],
): Uint8Array {
  if (csprng.length < 16) throw new RangeError("csprng too short");
  // 按 UTF-16 码元固定排序，消除 Promise.allSettled 完成顺序与设备 locale 差异
  const sorted = [...env].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const parts = [
    frame("xlr/v2/anchor", enc.encode(anchorISO)),
    frame("xlr/v2/csprng", csprng),
    ...sorted.map((e) => frame("xlr/v2/env/" + e.name, e.bytes)),
  ];
  const buf = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    buf.set(p, o);
    o += p.length;
  }
  return sha256(buf);
}
