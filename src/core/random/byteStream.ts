import { sha256 } from "@noble/hashes/sha2.js";

export function* byteStream(seed: Uint8Array): Generator<number, never, undefined> {
  if (seed.length !== 32) throw new RangeError("seed must be 32 bytes");
  const input = new Uint8Array(36);
  input.set(seed, 0);
  const view = new DataView(input.buffer);
  for (let c = 0; c <= 0xffffffff; c++) {
    view.setUint32(32, c);
    yield* sha256(input);
  }
  throw new RangeError("counter exhausted");
}
