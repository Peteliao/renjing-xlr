import { afterAll, describe, expect, it, vi } from "vitest";
import { chant, chantByTime } from "../../src/core/divination/chant";
import { EntropyManager } from "../../src/core/entropy/EntropyManager";
import type { CollectOptions } from "../../src/core/entropy/types";
import { DEFAULT_RULE_ID } from "../../src/core/divination/rules";
import { DivinationService } from "../../src/core/service/DivinationService";
import { HistoryStore, type HistoryBackend } from "../../src/storage/HistoryStore";
import { FakeProvider, fixedClock, hanging, MemoryBackend, varied } from "../helpers/fixtures";

const originalTZ = process.env.TZ;
process.env.TZ = "UTC";
afterAll(() => {
  if (originalTZ === undefined) delete process.env.TZ;
  else process.env.TZ = originalTZ;
});

// 2024-02-10 03:00 UTC = 甲辰年正月初一寅时
const CLOCK = "2024-02-10T03:00:00.000Z";

class SpyEntropyManager extends EntropyManager {
  lastOptions?: CollectOptions;

  override async collect(opts: CollectOptions = {}) {
    this.lastOptions = opts;
    return super.collect(opts);
  }
}

function makeService(
  clockIso: string = CLOCK,
  store: HistoryStore = new HistoryStore({ backend: new MemoryBackend() }),
): { service: DivinationService; store: HistoryStore; entropy: SpyEntropyManager } {
  const entropy = new SpyEntropyManager({
    crypto: new FakeProvider("crypto", async () => varied(32)),
    auxiliary: [new FakeProvider("interaction", async () => varied(24))],
  });
  return { service: new DivinationService(fixedClock(clockIso), entropy, store), store, entropy };
}

describe("DivinationService 时间起课", () => {
  it("不依赖随机数，结果确定并入库", async () => {
    const { service, store, entropy } = makeService();

    const { record, saved } = await service.divine({ mode: "time" });

    expect(saved).toBe(true);
    expect(record).toMatchObject({
      schemaVersion: 2,
      mode: "time",
      ruleId: DEFAULT_RULE_ID,
      dayBoundary: "00:00",
      anchor: CLOCK,
      timezone: "UTC",
      lunar: { year: 2024, month: 1, isLeap: false, day: 1, shichen: 3 },
      inputs: [1, 1, 3],
      palaces: [0, 0, 2],
    });
    expect(record.entropy).toBeUndefined();
    expect(record.timePalaces).toBeUndefined();
    expect(entropy.lastOptions).toBeUndefined();
    expect(await store.get(record.id)).toEqual(record);
  });

  it("同一规则包与换日口径下可复现", async () => {
    const { service } = makeService();
    const first = await service.divine({ mode: "time" });
    const second = await service.divine({ mode: "time" });

    expect(second.record.inputs).toEqual(first.record.inputs);
    expect(second.record.palaces).toEqual(first.record.palaces);
    expect(second.record.id).not.toBe(first.record.id);
  });

  it("23:00 换日口径改变农历与时间落宫", async () => {
    const { service } = makeService("2024-02-09T23:30:00.000Z");

    const midnight = await service.divine({ mode: "time", dayBoundary: "00:00" });
    expect(midnight.record.lunar).toEqual({ year: 2023, month: 12, isLeap: false, day: 30, shichen: 1 });

    const zishi = await service.divine({ mode: "time", dayBoundary: "23:00" });
    expect(zishi.record.lunar).toEqual({ year: 2024, month: 1, isLeap: false, day: 1, shichen: 1 });
    expect(zishi.record.palaces).toEqual(chantByTime(1, 1, 1));
  });

  it("问题文本仅在 saveQuestion 为真时落盘", async () => {
    const { service, store } = makeService();

    const unsaved = await service.divine({ mode: "time", question: "所问之事" });
    expect(unsaved.record.question).toBeUndefined();

    const saved = await service.divine({ mode: "time", question: "所问之事", saveQuestion: true });
    expect(saved.record.question).toBe("所问之事");
    expect((await store.get(saved.record.id))?.question).toBe("所问之事");
  });

  it("无 crypto 环境下仍可起课（newId 兜底）", async () => {
    vi.stubGlobal("crypto", undefined);
    try {
      const { service } = makeService();
      const { record, saved } = await service.divine({ mode: "time" });
      expect(saved).toBe(true);
      expect(record.id.startsWith("t-")).toBe(true);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("DivinationService 手动报数", () => {
  it("接受 1–999 并保留时间起课对照", async () => {
    const { service } = makeService();

    const { record } = await service.divine({ mode: "numbers", manualNumbers: [7, 13, 29] });

    expect(record).toMatchObject({
      mode: "numbers",
      numberSource: "manual",
      inputs: [7, 13, 29],
      timePalaces: [0, 0, 2],
    });
    expect(record.palaces).toEqual(chant(7, 13, 29));
    expect(record.entropy).toBeUndefined();
  });

  it("越界报数抛 RangeError 且不入库", async () => {
    const backend = new MemoryBackend();
    const { service } = makeService(CLOCK, new HistoryStore({ backend }));

    for (const numbers of [
      [0, 1, 1],
      [1, 1000, 1],
      [1.5, 1, 1],
    ] as [number, number, number][]) {
      await expect(service.divine({ mode: "numbers", manualNumbers: numbers })).rejects.toThrow(
        RangeError,
      );
    }
    expect(backend.records.size).toBe(0);
  });
});

describe("DivinationService 自动报数", () => {
  it("以 CSPRNG 为基础生成 1–36 三数并写入熵报告", async () => {
    const { service } = makeService();

    const { record, saved } = await service.divine({ mode: "numbers" });

    expect(saved).toBe(true);
    expect(record).toMatchObject({ mode: "numbers", numberSource: "entropy", timePalaces: [0, 0, 2] });
    expect(record.inputs.every((n) => Number.isInteger(n) && n >= 1 && n <= 36)).toBe(true);
    expect(record.palaces).toEqual(chant(...record.inputs));
    expect(record.entropy).toEqual({
      providers: [
        { name: "crypto", status: "used", bytes: 32 },
        { name: "interaction", status: "used", bytes: 24 },
      ],
      fallback: false,
    });
  });

  it("采集窗口固定为 1500ms，服务层不接收动画参数", async () => {
    const { service, entropy } = makeService();
    await service.divine({ mode: "numbers" });

    expect(Object.keys(entropy.lastOptions ?? {}).sort()).toEqual(["signal", "timeoutMs"]);
    expect(entropy.lastOptions?.timeoutMs).toBe(1500);
  });
});

describe("DivinationService 取消与降级", () => {
  it("开始前已取消：抛 AbortError 且不入库", async () => {
    const backend = new MemoryBackend();
    const { service } = makeService(CLOCK, new HistoryStore({ backend }));
    const controller = new AbortController();
    controller.abort();

    await expect(service.divine({ mode: "time", signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(backend.records.size).toBe(0);
  });

  it("采集中取消：抛 AbortError 且不入库", async () => {
    const controller = new AbortController();
    const backend = new MemoryBackend();
    const entropy = new EntropyManager({
      crypto: new FakeProvider("crypto", async () => varied(32)),
      auxiliary: [
        new FakeProvider("aborting", async () => {
          controller.abort();
          return varied(24);
        }),
      ],
    });
    const service = new DivinationService(
      fixedClock(CLOCK),
      entropy,
      new HistoryStore({ backend }),
    );

    await expect(
      service.divine({ mode: "numbers", signal: controller.signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(backend.records.size).toBe(0);
  });

  it("进入持久化后取消不再中止，onPersistStart 先于写入触发", async () => {
    const controller = new AbortController();
    const events: string[] = [];
    const inner = new MemoryBackend();
    const backend: HistoryBackend = {
      put: async (record) => {
        events.push("put");
        controller.abort(); // 写入阶段被外部取消，不应再中止
        await inner.put(record);
      },
      putMany: (records) => inner.putMany(records),
      get: (id) => inner.get(id),
      getAll: () => inner.getAll(),
      delete: (id) => inner.delete(id),
    };
    const { service } = makeService(CLOCK, new HistoryStore({ backend }));

    const outcome = await service.divine({
      mode: "time",
      signal: controller.signal,
      onPersistStart: () => events.push("persist"),
    });

    expect(events).toEqual(["persist", "put"]);
    expect(outcome.saved).toBe(true);
    expect(await inner.get(outcome.record.id)).toEqual(outcome.record);
  });

  it("存储异常不阻断结果呈现", async () => {
    const failing: HistoryBackend = {
      put: async () => {
        throw new Error("disk full");
      },
      putMany: async () => {
        throw new Error("disk full");
      },
      get: async () => undefined,
      getAll: async () => [],
      delete: async () => {},
    };
    const { service } = makeService(CLOCK, new HistoryStore({ backend: failing }));

    const outcome = await service.divine({ mode: "time" });

    expect(outcome.saved).toBe(false);
    expect(outcome.saveError).toBe("disk full");
    expect(outcome.record.palaces).toEqual([0, 0, 2]);
  });

  it("并发双击防护", async () => {
    const entropy = new EntropyManager({
      crypto: new FakeProvider("crypto", async () => varied(32)),
      auxiliary: [new FakeProvider("stuck", hanging)],
    });
    const service = new DivinationService(
      fixedClock(CLOCK),
      entropy,
      new HistoryStore({ backend: new MemoryBackend() }),
    );
    const controller = new AbortController();

    const first = service.divine({ mode: "numbers", signal: controller.signal });
    await expect(service.divine({ mode: "time" })).rejects.toThrow("busy");

    controller.abort();
    await expect(first).rejects.toMatchObject({ name: "AbortError" });
  });
});
