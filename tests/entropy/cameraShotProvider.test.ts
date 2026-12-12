import { describe, expect, it } from "vitest";
import {
  CAMERA_CROP,
  CAMERA_FRAMES,
  CameraShotProvider,
  probeCamera,
  type CameraEnvironment,
  type CameraStream,
} from "../../src/core/entropy/CameraShotProvider";
import { EntropyManager } from "../../src/core/entropy/EntropyManager";
import { InteractionProvider } from "../../src/core/entropy/InteractionProvider";
import { DivinationService } from "../../src/core/service/DivinationService";
import { HistoryStore } from "../../src/storage/HistoryStore";
import { validateRecord } from "../../src/storage/recordSchema";
import { entropyLines } from "../../src/ui/present";
import { auxiliaryProviders } from "../../src/ui/useDivination";
import { baseEntropyRecord, FakeProvider, fixedClock, MemoryBackend, varied } from "../helpers/fixtures";

const PIXELS = CAMERA_CROP * CAMERA_CROP;
const CLOCK = "2024-02-10T03:00:00.000Z";

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 每帧每像素独立抖动的暗场/弱光帧：帧间差分的最低位应当近似均匀。 */
function noisyFrames(base: number, seed: number, count = CAMERA_FRAMES): Uint8Array[] {
  const random = mulberry32(seed);
  return Array.from({ length: count }, () => {
    const frame = new Uint8Array(PIXELS);
    for (let index = 0; index < PIXELS; index += 1) frame[index] = base + Math.floor(random() * 4);
    return frame;
  });
}

function flatFrames(value: number, count = CAMERA_FRAMES): Uint8Array[] {
  return Array.from({ length: count }, () => new Uint8Array(PIXELS).fill(value));
}

interface MockOptions {
  frames: readonly Uint8Array[];
  secure?: boolean;
  noMedia?: boolean;
  mediaError?: Error;
  /** 授权弹窗迟迟不返回，用于验证中止后迟到的流也会被停掉 */
  deferStream?: boolean;
  hangFrames?: boolean;
  noContext?: boolean;
  /** 依次返回的 readyState；用尽后保持最后一个值 */
  readyStates?: readonly number[];
}

function makeCamera(options: MockOptions) {
  const state = {
    getUserMedia: 0,
    stopped: 0,
    drawn: 0,
    plays: 0,
  };
  let releaseStream: ((stream: CameraStream) => void) | undefined;
  const track = {
    stop: () => {
      state.stopped += 1;
    },
  };
  const stream: CameraStream = { getVideoTracks: () => [track] };

  const media = {
    getUserMedia: (): Promise<CameraStream> => {
      state.getUserMedia += 1;
      if (options.mediaError) return Promise.reject(options.mediaError);
      if (options.deferStream) {
        return new Promise<CameraStream>((resolve) => {
          releaseStream = resolve;
        });
      }
      return Promise.resolve(stream);
    },
  };

  const readyStates = [...(options.readyStates ?? [4])];
  const video = {
    srcObject: null as unknown,
    muted: false,
    playsInline: false,
    get readyState(): number {
      return readyStates.length > 1 ? (readyStates.shift() as number) : readyStates[0];
    },
    videoWidth: 320,
    videoHeight: 240,
    play: (): Promise<void> => {
      state.plays += 1;
      return Promise.resolve();
    },
  };

  const env: CameraEnvironment = {
    secure: options.secure ?? true,
    ...(options.noMedia ? {} : { media }),
    createVideo: () => video,
    createContext: () =>
      options.noContext
        ? null
        : {
            drawImage: () => {
              state.drawn += 1;
            },
            getImageData: () => {
              const frame = options.frames[Math.min(state.drawn - 1, options.frames.length - 1)];
              const data = new Uint8ClampedArray(PIXELS * 4);
              for (let index = 0; index < PIXELS; index += 1) data[index * 4 + 1] = frame[index];
              return { data };
            },
          },
    waitForFrame: () =>
      options.hangFrames ? new Promise<void>(() => {}) : Promise.resolve(),
  };

  return { env, state, video, releaseStream: () => releaseStream?.(stream) };
}

function managerWith(provider: CameraShotProvider): EntropyManager {
  return new EntropyManager({
    crypto: new FakeProvider("crypto", async () => varied(32)),
    auxiliary: [provider],
  });
}

function serviceWith(provider: CameraShotProvider): DivinationService {
  return new DivinationService(
    fixedClock(CLOCK),
    managerWith(provider),
    new HistoryStore({ backend: new MemoryBackend() }),
  );
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe("摄像头遮光取噪：默认静默", () => {
  it("开关关闭时不构造摄像头源，采集全程不调用任何摄像头 API", async () => {
    let calls = 0;
    const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        mediaDevices: {
          getUserMedia: () => {
            calls += 1;
            return Promise.reject(new Error("不该被调用"));
          },
        },
      },
    });
    try {
      const interaction = new InteractionProvider(() => 0);
      const providers = auxiliaryProviders(false, interaction);
      expect(providers.map((provider) => provider.name)).toEqual(["interaction", "performance"]);

      const result = await new EntropyManager({
        crypto: new FakeProvider("crypto", async () => varied(32)),
        auxiliary: () => providers,
      }).collect();

      expect(calls).toBe(0);
      expect(result.report.providers.map((provider) => provider.name)).toEqual([
        "crypto",
        "interaction",
        "performance",
      ]);
    } finally {
      if (original) Object.defineProperty(globalThis, "navigator", original);
      else delete (globalThis as { navigator?: unknown }).navigator;
    }
  });

  it("开关开启时才把摄像头源加入本次采集", () => {
    const interaction = new InteractionProvider(() => 0);
    expect(auxiliaryProviders(true, interaction).map((provider) => provider.name)).toEqual([
      "interaction",
      "performance",
      "camera",
    ]);
  });
});

describe("摄像头遮光取噪：有效采样与资源释放", () => {
  it("微弱帧间噪声的正常亮度帧产出 32 字节样本并停掉轨道", async () => {
    const camera = makeCamera({ frames: noisyFrames(40, 20261212) });
    const provider = new CameraShotProvider(camera.env);

    const bytes = await provider.collect(new AbortController().signal);

    expect(bytes).toHaveLength(32);
    expect(new Set(bytes).size).toBeGreaterThan(1);
    expect(camera.state.getUserMedia).toBe(1);
    expect(camera.state.plays).toBe(1);
    expect(camera.state.drawn).toBe(CAMERA_FRAMES);
    expect(camera.state.stopped).toBe(1);
    // iOS Safari 兼容：离屏 video 必须静音 + playsinline，采完立即解绑流。
    expect(camera.video.muted).toBe(true);
    expect(camera.video.playsInline).toBe(true);
    expect(camera.video.srcObject).toBeNull();
  });

  it("首帧未解码时等 readyState 到位再连拍，不把全黑首帧误判成欠曝", async () => {
    const camera = makeCamera({ frames: noisyFrames(40, 99), readyStates: [0, 0, 4] });
    const provider = new CameraShotProvider(camera.env);

    const bytes = await provider.collect(new AbortController().signal);

    expect(bytes).toHaveLength(32);
    expect(camera.state.drawn).toBe(CAMERA_FRAMES);
    expect(camera.state.stopped).toBe(1);
  });

  it("画面始终不就绪时失败并停轨，不拖住采集窗口", async () => {
    const camera = makeCamera({ frames: noisyFrames(40, 1), readyStates: [0] });
    const provider = new CameraShotProvider(camera.env);

    const result = await managerWith(provider).collect();

    expect(result.report.providers[1]).toMatchObject({ name: "camera", status: "failed" });
    expect(result.report.fallback).toBe(true);
    expect(camera.state.drawn).toBe(0);
    expect(camera.state.stopped).toBe(1);
  });

  it("弱光帧同样通过自检，并被 EntropyManager 记为 used", async () => {
    const camera = makeCamera({ frames: noisyFrames(6, 7) });
    const provider = new CameraShotProvider(camera.env);

    const result = await managerWith(provider).collect();

    expect(result.report.providers[1]).toEqual({ name: "camera", status: "used", bytes: 32 });
    expect(result.used.map((source) => source.name)).toEqual(["camera"]);
    expect(result.report.fallback).toBe(false);
    expect(camera.state.stopped).toBe(1);
  });
});

describe("摄像头遮光取噪：对抗与故障样本拒收", () => {
  const cases = [
    { title: "静态重放帧（帧间零差异）", frames: flatFrames(40), reason: "unhealthy" },
    { title: "全黑帧", frames: flatFrames(0), reason: "underexposed" },
    { title: "全白过曝帧", frames: flatFrames(255), reason: "overexposed" },
    {
      title: "常量差分帧（每帧整体 +1）",
      frames: Array.from({ length: CAMERA_FRAMES }, (_, index) =>
        new Uint8Array(PIXELS).fill(40 + index),
      ),
      reason: "unhealthy",
    },
  ];

  for (const item of cases) {
    it(`${item.title}判 failed，起课仍由 CSPRNG 完成`, async () => {
      const camera = makeCamera({ frames: item.frames });
      const provider = new CameraShotProvider(camera.env);

      const { record, saved } = await serviceWith(provider).divine({ mode: "numbers" });

      expect(saved).toBe(true);
      expect(record.entropy?.providers.find((entry) => entry.name === "camera")).toEqual({
        name: "camera",
        status: "failed",
        bytes: 0,
        reason: item.reason,
      });
      expect(record.entropy?.fallback).toBe(true);
      expect(record.inputs.every((n) => Number.isInteger(n) && n >= 1 && n <= 36)).toBe(true);
      expect(camera.state.stopped).toBe(1);
    });
  }
});

describe("摄像头遮光取噪：权限拒绝对接与中止清理", () => {
  it("NotAllowedError 平滑降级，不泄漏轨道", async () => {
    const error = new Error("Permission denied");
    error.name = "NotAllowedError";
    const camera = makeCamera({ frames: noisyFrames(40, 1), mediaError: error });

    const { record } = await serviceWith(new CameraShotProvider(camera.env)).divine({ mode: "numbers" });

    expect(record.entropy?.providers[1]).toMatchObject({ name: "camera", status: "failed" });
    expect(record.entropy?.fallback).toBe(true);
    expect(camera.state.stopped).toBe(0);
  });

  it("NotFoundError 与无摄像头环境降级为 failed / skipped", async () => {
    const notFound = new Error("Requested device not found");
    notFound.name = "NotFoundError";
    const missing = makeCamera({ frames: noisyFrames(40, 1), mediaError: notFound });
    const failed = await managerWith(new CameraShotProvider(missing.env)).collect();
    expect(failed.report.providers[1]).toMatchObject({ name: "camera", status: "failed" });

    const absent = makeCamera({ frames: noisyFrames(40, 1), noMedia: true });
    const skipped = await managerWith(new CameraShotProvider(absent.env)).collect();
    expect(skipped.report.providers[1]).toEqual({
      name: "camera",
      status: "skipped",
      bytes: 0,
      reason: "unavailable",
    });
    expect(absent.state.getUserMedia).toBe(0);
  });

  it("非安全上下文不调用 getUserMedia，直接记为 unavailable", async () => {
    const camera = makeCamera({ frames: noisyFrames(40, 1), secure: false });
    const provider = new CameraShotProvider(camera.env);

    expect(provider.available()).toBe(false);
    const result = await managerWith(provider).collect();

    expect(result.report.providers[1]).toEqual({
      name: "camera",
      status: "skipped",
      bytes: 0,
      reason: "unavailable",
    });
    expect(camera.state.getUserMedia).toBe(0);
  });

  it("采集中被外部取消：抛 AbortError 且轨道在 finally 中停掉", async () => {
    const camera = makeCamera({ frames: noisyFrames(40, 1), hangFrames: true });
    const provider = new CameraShotProvider(camera.env);
    const controller = new AbortController();

    const pending = provider.collect(controller.signal);
    await tick();
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(camera.state.stopped).toBe(1);
  });

  it("授权弹窗期间取消：迟到的流也会被补停，不泄漏镜头灯", async () => {
    const camera = makeCamera({ frames: noisyFrames(40, 1), deferStream: true });
    const provider = new CameraShotProvider(camera.env);
    const controller = new AbortController();

    const pending = provider.collect(controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });

    camera.releaseStream();
    await tick();
    expect(camera.state.stopped).toBe(1);
  });

  it("canvas 2d 不可用时失败并停轨", async () => {
    const camera = makeCamera({ frames: noisyFrames(40, 1), noContext: true });
    await expect(new CameraShotProvider(camera.env).collect(new AbortController().signal)).rejects.toThrow();
    expect(camera.state.stopped).toBe(1);
  });
});

describe("摄像头预授权", () => {
  it("成功时立刻停轨，失败时按原因分类", async () => {
    const ok = makeCamera({ frames: noisyFrames(40, 1) });
    expect(await probeCamera(ok.env)).toEqual({ ok: true });
    expect(ok.state.getUserMedia).toBe(1);
    expect(ok.state.stopped).toBe(1);

    const denied = new Error("denied");
    denied.name = "NotAllowedError";
    expect(await probeCamera(makeCamera({ frames: [], mediaError: denied }).env)).toEqual({
      ok: false,
      reason: "denied",
    });
    expect(await probeCamera(makeCamera({ frames: [], secure: false }).env)).toEqual({
      ok: false,
      reason: "insecure",
    });
    expect(await probeCamera(makeCamera({ frames: [], noMedia: true }).env)).toEqual({
      ok: false,
      reason: "unsupported",
    });
  });
});

describe("摄像头采样记录的文案与导入导出", () => {
  it("文案只说参与状态与自检原因，不出现真随机或熵值措辞", () => {
    const lines = entropyLines({
      providers: [
        { name: "crypto", status: "used", bytes: 32 },
        { name: "camera", status: "used", bytes: 32 },
      ],
      fallback: false,
    });
    expect(lines[1].label).toBe("设备传感器噪声（实验）");
    expect(lines[1].text).toBe("设备传感器噪声参与（32 字节）");

    const failed = entropyLines({
      providers: [
        { name: "crypto", status: "used", bytes: 32 },
        { name: "camera", status: "failed", bytes: 0, reason: "unhealthy" },
      ],
      fallback: true,
    });
    expect(failed[1].text).toBe("帧间差异不足，未通过自检");
    for (const line of [...lines, ...failed]) {
      expect(line.text).not.toMatch(/真随机|TRNG|熵值/);
    }
  });

  it("带摄像头条目（used 与 failed 原因）的记录 JSON 往返后仍通过校验", () => {
    const records = [
      {
        ...baseEntropyRecord,
        entropy: {
          providers: [
            { name: "crypto", status: "used", bytes: 32 },
            { name: "camera", status: "used", bytes: 32 },
          ],
          fallback: false,
        },
      },
      {
        ...baseEntropyRecord,
        entropy: {
          providers: [
            { name: "crypto", status: "used", bytes: 32 },
            { name: "camera", status: "failed", bytes: 0, reason: "underexposed" },
          ],
          fallback: true,
        },
      },
    ];

    for (const record of records) {
      expect(validateRecord(JSON.parse(JSON.stringify(record)))).toEqual(record);
    }
  });
});
