import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { mix } from "../../src/core/random/mix";

const anchorISO = "2026-12-11T03:04:05.000Z";
const csprng = Uint8Array.from({ length: 32 }, (_, i) => i);
const interaction = Uint8Array.from({ length: 16 }, (_, i) => i + 1);
const performance = Uint8Array.from({ length: 16 }, (_, i) => 16 - i);
const env = [
  { name: "interaction", bytes: interaction },
  { name: "performance", bytes: performance },
];

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");

const MIX_KAT = "87511a25c987b95749c470f90c9ad2e1c638826555c87d64dd4bd3e057e4955b";

/** 按方案的分帧规则手工拼装，再用 node:crypto 求 SHA-256，作为独立实现。 */
function expectedMix(
  anchor: string,
  rng: Uint8Array,
  sources: { name: string; bytes: Uint8Array }[],
): string {
  const enc = new TextEncoder();
  const frame = (tag: string, data: Uint8Array): Buffer => {
    const t = enc.encode(tag);
    const out = new Uint8Array(6 + t.length + data.length);
    const view = new DataView(out.buffer);
    view.setUint16(0, t.length);
    out.set(t, 2);
    view.setUint32(2 + t.length, data.length);
    out.set(data, 6 + t.length);
    return Buffer.from(out);
  };
  const parts = [
    frame("xlr/v2/anchor", enc.encode(anchor)),
    frame("xlr/v2/csprng", rng),
    ...[...sources]
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .map((source) => frame(`xlr/v2/env/${source.name}`, source.bytes)),
  ];
  return createHash("sha256").update(Buffer.concat(parts)).digest("hex");
}

describe("mix", () => {
  it("固定输入的已知答案（KAT）逐字节一致", () => {
    expect(hex(mix(anchorISO, csprng, env))).toBe(MIX_KAT);
  });

  it("与 node:crypto 的独立实现一致", () => {
    expect(hex(mix(anchorISO, csprng, env))).toBe(expectedMix(anchorISO, csprng, env));
  });

  it("辅助源乱序输入结果相同", () => {
    expect(hex(mix(anchorISO, csprng, [...env].reverse()))).toBe(MIX_KAT);
  });

  it("改动任一输入结果必须变化", () => {
    const base = hex(mix(anchorISO, csprng, env));
    const changedCsprng = Uint8Array.from(csprng);
    changedCsprng[31] = (changedCsprng[31] + 1) % 256;
    const changedInteraction = Uint8Array.from(interaction);
    changedInteraction[0] = 99;

    const variants = [
      hex(mix("2026-12-11T03:04:05.001Z", csprng, env)),
      hex(mix(anchorISO, changedCsprng, env)),
      hex(
        mix(anchorISO, csprng, [
          { name: "interaction", bytes: changedInteraction },
          { name: "performance", bytes: performance },
        ]),
      ),
      hex(
        mix(anchorISO, csprng, [
          { name: "interaction", bytes: interaction },
          { name: "perf", bytes: performance },
        ]),
      ),
    ];
    for (const value of variants) expect(value).not.toBe(base);
  });

  it("csprng 短于 16 字节抛 RangeError", () => {
    expect(() => mix(anchorISO, new Uint8Array(15), env)).toThrow(RangeError);
  });
});
