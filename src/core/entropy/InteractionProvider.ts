import type { EntropyProvider } from "./types";

export interface InteractionSample {
  /** performance.now() 时间戳（毫秒） */
  t: number;
  x: number;
  y: number;
}

/** 每个样本的编码字节数：uint32 微秒级耗时 + uint16 x + uint16 y。 */
export const SAMPLE_BYTES = 8;

const RING_CAPACITY = 64;
const POINTER_EVENTS = ["pointerdown", "pointermove", "pointerup", "pointercancel"] as const;

interface ActivePress {
  pointerId: number;
  /** 按下时刻的采样时间戳；与 pointerdown 样本共用同一次 now() 读数 */
  startT: number;
  /** 按压坐标，pointermove 时随最新事件更新 */
  x: number;
  y: number;
}

function quantize(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(0xffff, Math.max(0, Math.round(value * 4)));
}

/**
 * 8 字节/样本小端编码：uint32 微秒级相对上一采样的耗时 + uint16 量化 x（1/4 像素）+ uint16 量化 y。
 * 用微秒而非毫秒，是为了让「按住不动」的静止按压也能产出真实耗时差异，而不是全零字节。
 */
export function encode(samples: readonly InteractionSample[]): Uint8Array {
  const out = new Uint8Array(samples.length * SAMPLE_BYTES);
  const view = new DataView(out.buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const base = i * SAMPLE_BYTES;
    const dtUs =
      i === 0
        ? 0
        : Math.min(0xffff_ffff, Math.max(0, Math.round((s.t - samples[i - 1].t) * 1000)));
    view.setUint32(base, dtUs, true);
    view.setUint16(base + 4, quantize(s.x), true);
    view.setUint16(base + 6, quantize(s.y), true);
  }
  return out;
}

/**
 * 起课交互区的触摸/指针时序采样。只记录交互区上的指针事件，不采集文本输入区与按键键值。
 * 缓冲为有界环形（最近 64 条），每次采集读取后立即清空，严禁跨次复用。
 * 边界保持诚实：这些只是真实手势事件的耗时与坐标样本，不宣称额外增加物理熵；
 * 纯键盘起课（0 指针事件）或无耗时/常量事件仍由上层 EntropyManager 记为 skipped。
 */
export class InteractionProvider implements EntropyProvider {
  readonly name = "interaction";

  private readonly ring: InteractionSample[] = [];
  private readonly active = new Map<number, ActivePress>();
  private readonly now: () => number;

  constructor(now: () => number = () => performance.now()) {
    this.now = now;
  }

  available(): boolean {
    return true;
  }

  record(sample: InteractionSample): void {
    this.push(sample);
  }

  private push(sample: InteractionSample): void {
    if (this.ring.length >= RING_CAPACITY) this.ring.shift();
    this.ring.push(sample);
  }

  /** 挂载到起课交互区，返回解除挂载函数。 */
  attach(target: HTMLElement): () => void {
    const handler = (event: Event): void => {
      const e = event as PointerEvent;
      const t = this.now();
      switch (e.type) {
        case "pointerdown":
          this.active.set(e.pointerId, { pointerId: e.pointerId, startT: t, x: e.clientX, y: e.clientY });
          break;
        case "pointerup":
        case "pointercancel":
          this.active.delete(e.pointerId);
          break;
        default: {
          const press = this.active.get(e.pointerId);
          if (press) {
            press.x = e.clientX;
            press.y = e.clientY;
          }
          break;
        }
      }
      this.push({ t, x: e.clientX, y: e.clientY });
    };
    for (const type of POINTER_EVENTS) target.addEventListener(type, handler, { passive: true });
    return () => {
      for (const type of POINTER_EVENTS) target.removeEventListener(type, handler);
    };
  }

  async collect(_signal: AbortSignal): Promise<Uint8Array> {
    const t = this.now();
    // 静止按压补采样：pointerdown 与 pointerup 之间可能一个事件也没有（按住掌心 600ms
    // 触发起课正是这种形态）。采集时刻若仍有进行中的按压，主动读取其累计微秒时长与
    // 按压坐标，把「按下起点」与「当前时刻」作为有效手势样本写入缓冲，
    // 保证按住不动也能产出 ≥16 字节的非全等样本。
    for (const press of this.active.values()) {
      if (!this.ring.some((s) => s.t === press.startT)) {
        this.push({ t: press.startT, x: press.x, y: press.y });
      }
      this.push({ t, x: press.x, y: press.y });
    }
    const samples = this.ring.slice();
    this.ring.length = 0;
    if (samples.length === 0) return new Uint8Array(0);
    // 诚实边界：全等样本（同一时刻、同一坐标，无耗时也无位移）编码为全零字节，
    // 让上层 EntropyManager 按 constant 记 skipped；不因为坐标常量非零就冒充有变化。
    const first = samples[0];
    if (samples.every((s) => s.t === first.t && s.x === first.x && s.y === first.y)) {
      return new Uint8Array(samples.length * SAMPLE_BYTES);
    }
    return encode(samples);
  }
}
