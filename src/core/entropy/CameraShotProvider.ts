import { sha256 } from "@noble/hashes/sha2.js";
import { abortError, CameraUnavailableError } from "./errors";
import type { EntropyProvider } from "./types";

/** 中心裁切边长：每帧只读 128×128 像素的绿通道。 */
export const CAMERA_CROP = 128;
/** 连拍帧数：9 帧给出 8 组同坐标跨帧差分。 */
export const CAMERA_FRAMES = 9;
const FRAME_INTERVAL_MS = 33;
const READY_POLL_MS = 33;
const READY_ATTEMPTS = 6;
/** HTMLMediaElement.HAVE_CURRENT_DATA：首帧已解码，可以开始取像素。 */
const HAVE_CURRENT_DATA = 2;
const DARK_LIMIT = 2;
const BRIGHT_LIMIT = 253;
const MIN_CHANGED_RATIO = 0.01;
const ONES_MIN = 0.05;
const ONES_MAX = 0.95;
const RCT_ALPHA = 0.001;
const APT_WINDOW = 512;
const APT_Z = 4.5;

export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  video: { width: { ideal: 320 }, height: { ideal: 240 } },
  audio: false,
};

export type CameraUnhealthyReason = "underexposed" | "overexposed" | "unhealthy";

/** 自检不通过：reason 直接作为报告里的 reason 字段，供展示层映射成中性文案。 */
export class CameraUnhealthyError extends Error {
  override readonly name = "CameraUnhealthyError";

  constructor(readonly reason: CameraUnhealthyReason) {
    super(reason);
  }
}

export interface CameraTrack {
  stop(): void;
}

export interface CameraStream {
  getVideoTracks(): readonly CameraTrack[];
}

export interface CameraMediaDevices {
  getUserMedia(constraints: MediaStreamConstraints): Promise<CameraStream>;
}

export interface CameraVideo {
  srcObject: unknown;
  muted: boolean;
  playsInline: boolean;
  readonly readyState: number;
  readonly videoWidth: number;
  readonly videoHeight: number;
  play(): Promise<void>;
}

export interface CameraContext {
  drawImage(
    source: unknown,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    dw: number,
    dh: number,
  ): void;
  getImageData(x: number, y: number, width: number, height: number): { data: Uint8ClampedArray };
}

export interface CameraEnvironment {
  secure: boolean;
  media?: CameraMediaDevices;
  createVideo(): CameraVideo;
  createContext(width: number, height: number): CameraContext | null;
  waitForFrame(video: CameraVideo): Promise<void>;
}

/**
 * 真实采集适配器：video 与 canvas 都不挂入 DOM，画面永不可见、永不保存。
 * 静止帧抓取优先用 requestVideoFrameCallback，退化时按固定间隔让出。
 */
export function browserCameraEnvironment(): CameraEnvironment {
  return {
    secure: typeof isSecureContext === "boolean" ? isSecureContext : false,
    media:
      typeof navigator === "undefined"
        ? undefined
        : (navigator.mediaDevices as unknown as CameraMediaDevices | undefined),
    createVideo() {
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      return video as unknown as CameraVideo;
    },
    createContext(width, height) {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas.getContext("2d", { willReadFrequently: true }) as unknown as CameraContext | null;
    },
    waitForFrame(video) {
      const request = (
        video as { requestVideoFrameCallback?: (callback: () => void) => number }
      ).requestVideoFrameCallback;
      return new Promise<void>((resolve) => {
        // 离屏 video 未必会「呈现」新帧，requestVideoFrameCallback 可能永不回调：
        // 用固定间隔兜底，保证每次取帧最多等待一帧间隔，不会挂住整个采集窗口。
        let settled = false;
        const finish = (): void => {
          if (settled) return;
          settled = true;
          resolve();
        };
        if (typeof request === "function") request.call(video, finish);
        setTimeout(finish, FRAME_INTERVAL_MS);
      });
    },
  };
}

function stopTracks(stream: CameraStream): void {
  for (const track of stream.getVideoTracks()) track.stop();
}

/** 让每次等待都能被外部取消或内部超时立刻打断，而不是等下一帧自然到来。 */
function raceSignal<T>(signal: AbortSignal, promise: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => reject(abortError());
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}

function readGreen(context: CameraContext, video: CameraVideo): Uint8Array {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (width <= 0 || height <= 0) throw new CameraUnavailableError("摄像头画面尚未就绪");
  const side = Math.min(width, height);
  context.drawImage(
    video,
    Math.floor((width - side) / 2),
    Math.floor((height - side) / 2),
    side,
    side,
    0,
    0,
    CAMERA_CROP,
    CAMERA_CROP,
  );
  const { data } = context.getImageData(0, 0, CAMERA_CROP, CAMERA_CROP);
  const green = new Uint8Array(CAMERA_CROP * CAMERA_CROP);
  for (let index = 0; index < green.length; index += 1) green[index] = data[index * 4 + 1];
  return green;
}

function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + z / 2);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

/** NIST SP 800-22 重复计数测试：游程数偏离期望过大即判不健康。 */
function repetitionCountTest(bits: Uint8Array, onesRatio: number): boolean {
  const n = bits.length;
  if (Math.abs(onesRatio - 0.5) >= 2 / Math.sqrt(n)) return false;
  let runs = 1;
  for (let index = 1; index < n; index += 1) if (bits[index] !== bits[index - 1]) runs += 1;
  const variance = 2 * n * onesRatio * (1 - onesRatio);
  const deviation = Math.sqrt(variance * (1 - 3 * onesRatio * (1 - onesRatio)));
  if (deviation === 0) return false;
  const expected = 1 + n * onesRatio * (1 - onesRatio) * 2;
  return erfc(Math.abs(runs - expected) / (deviation * Math.SQRT2)) >= RCT_ALPHA;
}

/** SP 800-90B 自适应比例测试：任一窗口内首比特占比越界即判不健康。 */
function adaptiveProportionTest(bits: Uint8Array): boolean {
  const windows = Math.floor(bits.length / APT_WINDOW);
  if (windows === 0) return false;
  const allowed = Math.ceil((APT_Z * Math.sqrt(APT_WINDOW)) / 2);
  for (let window = 0; window < windows; window += 1) {
    const base = window * APT_WINDOW;
    const reference = bits[base];
    let matches = 0;
    for (let index = 0; index < APT_WINDOW; index += 1) {
      if (bits[base + index] === reference) matches += 1;
    }
    if (Math.abs(matches - APT_WINDOW / 2) > allowed) return false;
  }
  return true;
}

function packBits(bits: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(bits.length / 8));
  for (let index = 0; index < bits.length; index += 1) {
    if (bits[index]) out[index >> 3] |= 1 << (index & 7);
  }
  return out;
}

/**
 * 只取「同坐标跨帧时间差分」的最低位：单帧像素的固定模式偏置与画面内容都被消掉，
 * 剩下的才是传感器自身的读出/散粒噪声抖动。全零或常量差分一律判 unhealthy，
 * 绝不把假零凑成样本。
 */
function extract(frames: readonly Uint8Array[]): Uint8Array {
  const pixels = frames[0].length;
  const diffCount = (frames.length - 1) * pixels;
  const bits = new Uint8Array(diffCount);
  let changed = 0;
  let ones = 0;
  let sum = 0;
  let cursor = 0;

  for (const frame of frames) for (let index = 0; index < pixels; index += 1) sum += frame[index];

  for (let f = 1; f < frames.length; f += 1) {
    const current = frames[f];
    const previous = frames[f - 1];
    for (let index = 0; index < pixels; index += 1) {
      const delta = current[index] - previous[index];
      if (delta !== 0) changed += 1;
      const bit = delta & 1;
      bits[cursor] = bit;
      cursor += 1;
      ones += bit;
    }
  }

  const mean = sum / (frames.length * pixels);
  if (mean <= DARK_LIMIT) throw new CameraUnhealthyError("underexposed");
  if (mean >= BRIGHT_LIMIT) throw new CameraUnhealthyError("overexposed");

  const changedRatio = changed / diffCount;
  const onesRatio = ones / diffCount;
  if (changedRatio < MIN_CHANGED_RATIO) throw new CameraUnhealthyError("unhealthy");
  if (onesRatio <= ONES_MIN || onesRatio >= ONES_MAX) throw new CameraUnhealthyError("unhealthy");
  if (!repetitionCountTest(bits, onesRatio)) throw new CameraUnhealthyError("unhealthy");
  if (!adaptiveProportionTest(bits)) throw new CameraUnhealthyError("unhealthy");

  return sha256(packBits(bits));
}

/**
 * 摄像头遮光取噪（实验）。只在用户主动开启开关后才会被加入本次采集；
 * 任何失败（无权限、无摄像头、非安全上下文、自检不通过、超时）都交给上层降级，
 * 但轨道一定在 finally 中停掉，镜头灯不会长亮。
 */
export class CameraShotProvider implements EntropyProvider {
  readonly name = "camera";
  private readonly env: CameraEnvironment;

  constructor(env: CameraEnvironment = browserCameraEnvironment()) {
    this.env = env;
  }

  available(): boolean {
    return this.env.secure && typeof this.env.media?.getUserMedia === "function";
  }

  /**
   * iOS Safari 的 play() 可能先于首帧解码返回：未到 HAVE_CURRENT_DATA 就 drawImage
   * 只会拿到全黑帧，误判成欠曝。轮询次数有上限，不会拖过采集窗口。
   */
  private async waitForReady(video: CameraVideo, signal: AbortSignal): Promise<void> {
    for (let attempt = 0; attempt < READY_ATTEMPTS; attempt += 1) {
      if (video.readyState >= HAVE_CURRENT_DATA) return;
      await raceSignal(
        signal,
        new Promise<void>((resolve) => setTimeout(resolve, READY_POLL_MS)),
      );
    }
    if (video.readyState < HAVE_CURRENT_DATA) {
      throw new CameraUnavailableError("摄像头画面尚未就绪");
    }
  }

  async collect(signal: AbortSignal): Promise<Uint8Array> {
    const media = this.env.media;
    if (!media) throw new CameraUnavailableError();

    let released = false;
    const pending = media.getUserMedia(CAMERA_CONSTRAINTS).then((stream) => {
      // 授权弹窗期间若已超时或被取消，轨道稍后才到手：这里补停，避免镜头灯长亮。
      if (released) stopTracks(stream);
      return stream;
    });
    void pending.catch(() => {});

    let stream: CameraStream;
    try {
      stream = await raceSignal(signal, pending);
    } catch (error) {
      released = true;
      throw error;
    }

    const video = this.env.createVideo();
    const frames: Uint8Array[] = [];
    try {
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await raceSignal(signal, video.play());
      await this.waitForReady(video, signal);
      const context = this.env.createContext(CAMERA_CROP, CAMERA_CROP);
      if (!context) throw new CameraUnavailableError("canvas 2d 不可用");
      for (let index = 0; index < CAMERA_FRAMES; index += 1) {
        await raceSignal(signal, this.env.waitForFrame(video));
        frames.push(readGreen(context, video));
      }
      return extract(frames);
    } finally {
      released = true;
      frames.length = 0;
      video.srcObject = null;
      stopTracks(stream);
    }
  }
}

export type CameraProbe = { ok: true } | { ok: false; reason: "insecure" | "unsupported" | "denied" | "unavailable" };

/**
 * 开关拨开时的预授权：必须在用户手势的同步上下文里调用（getUserMedia 之前不 await），
 * 拿到流后立刻停轨。起课时若再弹系统授权窗，1500ms 采集窗口必然超时。
 */
export async function probeCamera(env: CameraEnvironment = browserCameraEnvironment()): Promise<CameraProbe> {
  if (!env.secure) return { ok: false, reason: "insecure" };
  const media = env.media;
  if (typeof media?.getUserMedia !== "function") return { ok: false, reason: "unsupported" };
  try {
    stopTracks(await media.getUserMedia(CAMERA_CONSTRAINTS));
    return { ok: true };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return { ok: false, reason: name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable" };
  }
}
