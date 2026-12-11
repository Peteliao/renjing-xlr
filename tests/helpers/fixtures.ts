import type { EntropyProvider } from "../../src/core/entropy/types";
import type { Clock } from "../../src/core/calendar/Clock";
import { chant } from "../../src/core/divination/chant";
import type { HistoryBackend } from "../../src/storage/HistoryStore";
import type { DivinationRecord } from "../../src/types/domain";

export class FakeProvider implements EntropyProvider {
  readonly signals: AbortSignal[] = [];

  constructor(
    readonly name: string,
    private readonly behavior: (signal: AbortSignal) => Promise<Uint8Array>,
    private readonly isAvailable = true,
  ) {}

  available(): boolean {
    return this.isAvailable;
  }

  collect(signal: AbortSignal): Promise<Uint8Array> {
    this.signals.push(signal);
    return this.behavior(signal);
  }
}

export const varied = (length: number): Uint8Array =>
  Uint8Array.from({ length }, (_, i) => (i * 7 + 3) % 256);

export const constant = (length: number, value = 0): Uint8Array => new Uint8Array(length).fill(value);

export const hanging = (): Promise<Uint8Array> => new Promise<Uint8Array>(() => {});

export const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

export class MemoryBackend implements HistoryBackend {
  readonly records = new Map<string, DivinationRecord>();

  async put(record: DivinationRecord): Promise<void> {
    this.records.set(record.id, record);
  }

  async putMany(records: readonly DivinationRecord[]): Promise<void> {
    // 与 IndexedDB readwrite 事务对齐：任一条失败则恢复写入前快照，整批回滚。
    const snapshot = new Map(this.records);
    try {
      for (const record of records) await this.put(record);
    } catch (error) {
      this.records.clear();
      for (const [id, record] of snapshot) this.records.set(id, record);
      throw error;
    }
  }

  async get(id: string): Promise<DivinationRecord | undefined> {
    return this.records.get(id);
  }

  async getAll(): Promise<DivinationRecord[]> {
    return [...this.records.values()];
  }

  async delete(id: string): Promise<void> {
    this.records.delete(id);
  }
}

export const baseTimeRecord: DivinationRecord = {
  schemaVersion: 2,
  id: "11111111-1111-4111-8111-111111111111",
  anchor: "2024-02-09T16:00:00.000Z",
  timezone: "Asia/Taipei",
  ruleId: "xiaoliu-v1",
  dayBoundary: "00:00",
  lunar: { year: 2024, month: 1, isLeap: false, day: 1, shichen: 1 },
  inputs: [1, 1, 1],
  palaces: [0, 0, 0],
  mode: "time",
};

export const baseManualRecord: DivinationRecord = {
  schemaVersion: 2,
  id: "22222222-2222-4222-8222-222222222222",
  anchor: "2024-02-09T16:00:00.000Z",
  timezone: "Asia/Taipei",
  ruleId: "xiaoliu-v1",
  dayBoundary: "00:00",
  lunar: { year: 2024, month: 1, isLeap: false, day: 1, shichen: 1 },
  inputs: [7, 13, 29],
  palaces: chant(7, 13, 29),
  timePalaces: [0, 0, 0],
  mode: "numbers",
  numberSource: "manual",
};

export const baseEntropyRecord: DivinationRecord = {
  schemaVersion: 2,
  id: "33333333-3333-4333-8333-333333333333",
  anchor: "2024-02-09T16:00:00.000Z",
  timezone: "Asia/Taipei",
  ruleId: "xiaoliu-v1",
  dayBoundary: "00:00",
  lunar: { year: 2024, month: 1, isLeap: false, day: 1, shichen: 1 },
  inputs: [1, 36, 6],
  palaces: chant(1, 36, 6),
  timePalaces: [0, 0, 0],
  entropy: {
    providers: [
      { name: "crypto", status: "used", bytes: 32 },
      { name: "interaction", status: "skipped", bytes: 0, reason: "unavailable" },
    ],
    fallback: true,
  },
  mode: "numbers",
  numberSource: "entropy",
};
