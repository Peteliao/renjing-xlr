import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { chantByTime } from "../../src/core/divination/chant";
import {
  HistoryStore,
  ImportError,
  IndexedDbBackend,
  type ExportEnvelope,
} from "../../src/storage/HistoryStore";
import {
  lunarFromAnchor,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_RECORDS,
  validateRecord,
} from "../../src/storage/recordSchema";
import type { DivinationRecord } from "../../src/types/domain";
import {
  baseEntropyRecord,
  baseManualRecord,
  baseTimeRecord,
  MemoryBackend,
} from "../helpers/fixtures";

const envelope = (records: unknown[]): string =>
  JSON.stringify({ app: "renjing-xlr", formatVersion: 1, exportedAt: "2026-12-11T00:00:00.000Z", records });

const newStore = (): HistoryStore => new HistoryStore({ backend: new MemoryBackend() });

/** 按 anchor 重算自洽的时间起课记录，避免测试里写死与锚点矛盾的农历。 */
const timeRecordAt = (id: string, anchor: string): DivinationRecord => {
  const lunar = lunarFromAnchor(anchor, baseTimeRecord.timezone, baseTimeRecord.dayBoundary)!;
  return {
    ...baseTimeRecord,
    id,
    anchor,
    lunar,
    inputs: [lunar.month, lunar.day, lunar.shichen],
    palaces: chantByTime(lunar.month, lunar.day, lunar.shichen),
  };
};

/** 让第 N 条持久化抛错，模拟事务中途失败。 */
class FailingBackend extends MemoryBackend {
  constructor(private readonly failId: string) {
    super();
  }

  override async put(record: DivinationRecord): Promise<void> {
    if (record.id === this.failId) throw new Error("persist failed");
    await super.put(record);
  }
}

class SpyBatchBackend extends MemoryBackend {
  readonly batches: DivinationRecord[][] = [];

  override async putMany(records: readonly DivinationRecord[]): Promise<void> {
    this.batches.push([...records]);
    await super.putMany(records);
  }
}

describe("HistoryStore", () => {
  it("保存后按起课时间倒序列出", async () => {
    const store = newStore();
    await store.save(timeRecordAt("a", "2024-01-01T00:00:00.000Z"));
    await store.save(timeRecordAt("b", "2024-06-01T00:00:00.000Z"));

    expect((await store.list()).map((record) => record.id)).toEqual(["b", "a"]);
    expect((await store.get("a"))?.id).toBe("a");
  });

  it("写入前校验，非法记录不入库", async () => {
    const backend = new MemoryBackend();
    const store = new HistoryStore({ backend });

    await expect(store.save({ ...baseTimeRecord, palaces: [1, 1, 1] })).rejects.toThrow(/复算/);
    expect(backend.records.size).toBe(0);
  });

  it("导出再导入幂等去重", async () => {
    const source = newStore();
    await source.save(baseTimeRecord);
    await source.save(baseManualRecord);
    await source.save(baseEntropyRecord);
    const json = await source.exportJSON();

    const target = newStore();
    expect(await target.importJSON(json)).toEqual({ imported: 3, duplicates: 0, rejected: [], timezoneUnverified: 0 });
    expect(await target.importJSON(json)).toEqual({ imported: 0, duplicates: 3, rejected: [], timezoneUnverified: 0 });
    expect((await target.list()).length).toBe(3);
  });

  it("同 id 冲突保留本地记录", async () => {
    const store = newStore();
    await store.save({ ...baseTimeRecord, question: "本地" });

    const summary = await store.importJSON(
      envelope([{ ...baseTimeRecord, question: "导入" }]),
    );

    expect(summary).toEqual({ imported: 0, duplicates: 1, rejected: [], timezoneUnverified: 0 });
    expect((await store.get(baseTimeRecord.id))?.question).toBe("本地");
    expect((await store.get(baseTimeRecord.id))?.anchor).toBe(baseTimeRecord.anchor);
  });

  it("整包拒绝：解析失败、信封错误、体积与条数超限", async () => {
    const store = newStore();

    await expect(store.importJSON("{not json")).rejects.toThrow(ImportError);
    await expect(store.importJSON("[]")).rejects.toThrow(/对象/);
    await expect(store.importJSON(JSON.stringify({ formatVersion: 2, records: [] }))).rejects.toThrow(
      /formatVersion/,
    );
    await expect(store.importJSON(JSON.stringify({ formatVersion: 1, records: {} }))).rejects.toThrow(
      /records/,
    );
    await expect(store.importJSON("x".repeat(MAX_IMPORT_BYTES + 1))).rejects.toThrow(/字节/);
    await expect(
      store.importJSON(envelope(new Array(MAX_IMPORT_RECORDS + 1).fill(baseTimeRecord))),
    ).rejects.toThrow(/记录数/);
  });

  it("单条不合格记入 rejected，其余照常导入", async () => {
    const store = newStore();
    const summary = await store.importJSON(
      envelope([
        baseTimeRecord,
        { ...baseManualRecord, palaces: [5, 5, 5] },
        baseEntropyRecord,
      ]),
    );

    expect(summary.imported).toBe(2);
    expect(summary.duplicates).toBe(0);
    expect(summary.rejected).toHaveLength(1);
    expect(summary.rejected[0]).toMatchObject({ index: 1, id: baseManualRecord.id });
    expect(summary.rejected[0].reason).toMatch(/复算/);
    expect((await store.list()).length).toBe(2);
  });

  it("文件内重复 id 只导入一次", async () => {
    const store = newStore();
    const summary = await store.importJSON(envelope([baseTimeRecord, baseTimeRecord]));
    expect(summary).toEqual({ imported: 1, duplicates: 1, rejected: [], timezoneUnverified: 0 });
  });

  it("跨夏令时与跨时区的合法记录可导入", async () => {
    const store = newStore();
    const anchor = "2024-03-10T07:00:00.000Z"; // 纽约 03:00 EDT
    const lunar = lunarFromAnchor(anchor, "America/New_York", "00:00")!;
    const record = {
      ...baseTimeRecord,
      id: "dst",
      anchor,
      timezone: "America/New_York",
      lunar,
      inputs: [lunar.month, lunar.day, lunar.shichen],
      palaces: chantByTime(lunar.month, lunar.day, lunar.shichen),
    };

    expect(await store.importJSON(envelope([record]))).toEqual({
      imported: 1,
      duplicates: 0,
      rejected: [],
      timezoneUnverified: 0,
    });
    expect((await store.get("dst"))?.lunar).toEqual(lunar);
  });

  it("未知 ruleId 可导入", async () => {
    const store = newStore();
    const summary = await store.importJSON(envelope([{ ...baseTimeRecord, ruleId: "unknown-pack" }]));
    expect(summary.imported).toBe(1);
    expect((await store.get(baseTimeRecord.id))?.ruleId).toBe("unknown-pack");
  });

  it("导出信封结构固定，并带 appVersion 与 exportedAt", async () => {
    const store = newStore();
    await store.save(baseTimeRecord);
    const parsed = JSON.parse(await store.exportJSON()) as ExportEnvelope;
    expect(parsed.app).toBe("renjing-xlr");
    expect(parsed.formatVersion).toBe(1);
    expect(parsed.appVersion).toMatch(/^\d+\.\d+\.\d+/);
    expect(parsed.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(parsed.records).toHaveLength(1);
  });

  it("试算预览不写入；确认后才按单事务导入", async () => {
    const backend = new SpyBatchBackend();
    const store = new HistoryStore({ backend });
    await store.save(baseTimeRecord);

    const plan = await store.previewImport(
      envelope([baseManualRecord, { ...baseEntropyRecord, palaces: [5, 5, 5] }, baseTimeRecord]),
    );
    expect(plan.summary).toEqual({
      imported: 1,
      duplicates: 1,
      rejected: [{ index: 1, id: baseEntropyRecord.id, reason: expect.stringMatching(/复算/) }],
      timezoneUnverified: 0,
    });
    expect(backend.batches).toHaveLength(0);
    expect((await store.list()).map((record) => record.id)).toEqual([baseTimeRecord.id]);

    expect(await store.confirmImport(plan)).toEqual(plan.summary);
    expect(backend.batches).toHaveLength(1);
    expect((await store.list()).map((record) => record.id).sort()).toEqual(
      [baseTimeRecord.id, baseManualRecord.id].sort(),
    );
  });

  it("未知时区记录在预览中计入未核验条数，旧备份无 appVersion 也可导入", async () => {
    const store = newStore();
    const unverified = { ...baseManualRecord, id: "unknown-zone", timezone: "Not/AZone" };
    const oldBackup = JSON.stringify({
      app: "renjing-xlr",
      formatVersion: 1,
      exportedAt: "2024-01-01T00:00:00.000Z",
      records: [unverified],
    });

    const plan = await store.previewImport(oldBackup);
    expect(plan.summary.imported).toBe(1);
    expect(plan.summary.timezoneUnverified).toBe(1);
    await store.confirmImport(plan);
    expect((await store.get("unknown-zone"))?.timezone).toBe("Not/AZone");
  });

  it("全部校验去重后一次 putMany 写入，拒绝项与冲突项不进批次", async () => {
    const backend = new SpyBatchBackend();
    const store = new HistoryStore({ backend });
    await store.save(baseTimeRecord);

    const summary = await store.importJSON(
      envelope([
        baseManualRecord,
        { ...baseEntropyRecord, palaces: [5, 5, 5] },
        baseEntropyRecord,
        baseTimeRecord,
        baseManualRecord,
      ]),
    );

    expect(summary.imported).toBe(2);
    expect(summary.duplicates).toBe(2);
    expect(summary.rejected).toMatchObject([{ index: 1, id: baseEntropyRecord.id }]);
    expect(backend.batches).toHaveLength(1);
    expect(backend.batches[0].map((record) => record.id)).toEqual([
      baseManualRecord.id,
      baseEntropyRecord.id,
    ]);
  });

  it("第 N 条持久化异常：整批回滚，前 N-1 条均未写入", async () => {
    const backend = new FailingBackend("c");
    const store = new HistoryStore({ backend });
    const records = ["a", "b", "c", "d"].map((id) => ({ ...baseTimeRecord, id }));

    await expect(store.importJSON(envelope(records))).rejects.toThrow(/persist failed/);
    expect(backend.records.size).toBe(0);
    expect(await store.list()).toEqual([]);
  });

  it("IndexedDB 后端 putMany 在单事务中写入全部记录", async () => {
    const backend = new IndexedDbBackend(`xiaoliuren-batch-${Math.random().toString(36).slice(2)}`);
    const records = ["a", "b", "c"].map((id) => ({ ...baseTimeRecord, id }));

    await backend.putMany(records);
    await backend.putMany([]);
    expect((await backend.getAll()).map((record) => record.id).sort()).toEqual(["a", "b", "c"]);
  });

  it("IndexedDB 后端可读写与删除", async () => {
    const store = new HistoryStore({
      backend: new IndexedDbBackend(`xiaoliuren-test-${Math.random().toString(36).slice(2)}`),
    });

    await store.save(baseTimeRecord);
    expect((await store.get(baseTimeRecord.id))?.palaces).toEqual(baseTimeRecord.palaces);
    expect(await store.list()).toHaveLength(1);

    await store.remove(baseTimeRecord.id);
    expect(await store.get(baseTimeRecord.id)).toBeUndefined();
  });

  it("三种起课模式经 save 校验后可 JSON 往返", async () => {
    const store = newStore();
    for (const record of [baseTimeRecord, baseManualRecord, baseEntropyRecord]) {
      await store.save(record);
    }
    const records = await store.list();
    expect(records).toHaveLength(3);
    for (const record of records) {
      expect(validateRecord(JSON.parse(JSON.stringify(record)))).toEqual(record);
    }
  });

  it("导入记录带轻量来源标记，本地记录无标记且备份保留", async () => {
    const store = newStore();
    await store.save(baseTimeRecord);
    const summary = await store.importJSON(envelope([baseTimeRecord, baseManualRecord]));

    expect(summary.imported).toBe(1);
    expect((await store.get(baseTimeRecord.id))?.imported).toBeUndefined();
    expect((await store.get(baseManualRecord.id))?.imported).toBe(true);

    const backup = JSON.parse(await store.exportJSON()) as ExportEnvelope;
    const target = newStore();
    await target.importJSON(JSON.stringify(backup));
    expect((await target.get(baseManualRecord.id))?.imported).toBe(true);
  });

  it("大批量试算分段汇报进度", async () => {
    const store = newStore();
    const records = Array.from({ length: 450 }, (_, index) => ({
      ...baseManualRecord,
      id: `bulk-${index}`,
    }));
    const seen: { processed: number; total: number }[] = [];

    const plan = await store.previewImport(envelope(records), {
      yieldEvery: 200,
      onProgress: (progress) => seen.push(progress),
    });

    expect(plan.summary.imported).toBe(450);
    expect(seen.map((progress) => progress.processed)).toEqual([200, 400, 450]);
    expect(seen.every((progress) => progress.total === 450)).toBe(true);
  });
});
