import type { EntropyProvider } from "./types";

export interface InteractionSample {
  /** performance.now() 时间戳（毫秒） */
  t: number;
  x: number;
  y: number;
  pressure: number;
}

const RING_CAPACITY = 64;
const POINTER_EVENTS = ["pointerdown", "pointermove", "pointerup", "pointercancel"];

function encode(samples: readonly InteractionSample[]): Uint8Array {
  const out = new Uint8Array(samples.length * 4);
  const view = new DataView(out.buffer);
  let prev = samples[0];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const delta = Math.max(0, Math.round((s.t - prev.t) * 1000));
    const mixed =
      Math.imul(delta | 0, 0x9e3779b1) ^
      Math.imul(Math.round(s.x * 16) | 0, 0x85ebca6b) ^
      Math.imul(Math.round(s.y * 16) | 0, 0xc2b2ae35) ^
      Math.imul(Math.round(s.pressure * 255) | 0, 0x27d4eb2f);
    view.setUint32(i * 4, mixed >>> 0, true);
    prev = s;
  }
  return out;
}

/**
 * 起课交互区的触摸/指针时序采样。只记录交互区上的指针事件，不采集文本输入区与按键键值。
 * 缓冲为有界环形（最近 64 条），每次采集读取后立即清空，严禁跨次复用。
 */
export class InteractionProvider implements EntropyProvider {
  readonly name = "interaction";

  private readonly ring: InteractionSample[] = [];

  available(): boolean {
    return true;
  }

  record(sample: InteractionSample): void {
    if (this.ring.length >= RING_CAPACITY) this.ring.shift();
    this.ring.push(sample);
  }

  /** 挂载到起课交互区，返回解除挂载函数。 */
  attach(target: HTMLElement): () => void {
    const handler = (event: Event): void => {
      const e = event as PointerEvent;
      this.record({ t: performance.now(), x: e.clientX, y: e.clientY, pressure: e.pressure });
    };
    for (const type of POINTER_EVENTS) target.addEventListener(type, handler, { passive: true });
    return () => {
      for (const type of POINTER_EVENTS) target.removeEventListener(type, handler);
    };
  }

  async collect(_signal: AbortSignal): Promise<Uint8Array> {
    const samples = this.ring.slice();
    this.ring.length = 0;
    if (samples.length === 0) return new Uint8Array(0);
    return encode(samples);
  }
}
