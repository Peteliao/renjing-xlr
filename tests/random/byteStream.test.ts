import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { byteStream } from "../../src/core/random/byteStream";

const hex = (bytes: Uint8Array): string => Buffer.from(bytes).toString("hex");

/** 与 mix 的 KAT 种子一致，便于把「混合 → 扩展」串成一条已知答案链 */
const seed = Uint8Array.from(
  Buffer.from("87511a25c987b95749c470f90c9ad2e1c638826555c87d64dd4bd3e057e4955b", "hex"),
);
const STREAM_KAT =
  "864858d0fb916ded0a786a8702eaf1bccd97b70cb571c70744c9686dc98c26289" +
  "b9a2ea5204e2bcea66da4f8992bb49cf779db3c7deb51d67c946ebd5d4ff5db";

function take(stream: Generator<number>, count: number): Uint8Array {
  const out = new Uint8Array(count);
  for (let i = 0; i < count; i++) out[i] = stream.next().value;
  return out;
}

describe("byteStream", () => {
  it("前 64 字节的已知答案（KAT）逐字节一致", () => {
    expect(hex(take(byteStream(seed), 64))).toBe(STREAM_KAT);
  });

  it("计数器扩展：每 32 字节为 sha256(seed || 大端计数器)", () => {
    const block = (counter: number): Buffer =>
      createHash("sha256")
        .update(Buffer.concat([Buffer.from(seed), Buffer.from([0, 0, 0, counter])]))
        .digest();
    expect(hex(take(byteStream(seed), 64))).toBe(Buffer.concat([block(0), block(1)]).toString("hex"));
  });

  it("种子长度必须为 32 字节", () => {
    // 生成器函数体在首次 next() 时才执行
    expect(() => byteStream(new Uint8Array(31)).next()).toThrow(RangeError);
    expect(() => byteStream(new Uint8Array(33)).next()).toThrow(RangeError);
  });

  it("同种子同流，不同种子不同流", () => {
    expect(hex(take(byteStream(seed), 64))).toBe(hex(take(byteStream(seed), 64)));
    const other = Uint8Array.from(seed);
    other[0] = (other[0] + 1) % 256;
    expect(hex(take(byteStream(other), 64))).not.toBe(STREAM_KAT);
  });
});
