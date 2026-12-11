import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  HistoryStore,
  ImportError,
  IndexedDbBackend,
  type ExportEnvelope,
} from "../../src/storage/HistoryStore";
import { MAX_IMPORT_BYTES, MAX_IMPORT_RECORDS } from "../../src/storage/recordSchema";
import {
  baseEntropyRecord,
  baseManualRecord,
  baseTimeRecord,
  MemoryBackend,
} from "../helpers/fixtures";

const envelope = (records: unknown[]): string =>
  JSON.stringify({ app: "renjing-xlr", formatVersion: 1, exportedAt: "2026-12-11T00:00:00.000Z", records });

const newStore = (): HistoryStore => new HistoryStore({ backend: new MemoryBackend() });

describe("HistoryStore", () => {
  it("保存后按起课时间倒序列出", async () => {
    const store = newStore();
    await store.save({ ...baseTimeRecord, id: "a", anchor: "2024-01-01T00:00:00.000Z" });
    await store.save({ ...baseTimeRecord, id: "b", anchor: "2024-06-01T00:00:00.000Z" });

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
    expect(await target.importJSON(json)).toEqual({ imported: 3, duplicates: 0, rejected: [] });
    expect(await target.importJSON(json)).toEqual({ imported: 0, duplicates: 3, rejected: [] });
    expect((await target.list()).length).toBe(3);
  });

  it("同 id 冲突保留本地记录", async () => {
    const store = newStore();
    await store.save({ ...baseTimeRecord, question: "本地" });

    const summary = await store.importJSON(
      envelope([{ ...baseTimeRecord, question: "导入", anchor: "2020-01-01T00:00:00.000Z" }]),
    );

    expect(summary).toEqual({ imported: 0, duplicates: 1, rejected: [] });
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
    expect(summary).toEqual({ imported: 1, duplicates: 1, rejected: [] });
  });

  it("未知 ruleId 可导入", async () => {
    const store = newStore();
    const summary = await store.importJSON(envelope([{ ...baseTimeRecord, ruleId: "unknown-pack" }]));
    expect(summary.imported).toBe(1);
    expect((await store.get(baseTimeRecord.id))?.ruleId).toBe("unknown-pack");
  });

  it("导出信封结构固定", async () => {
    const store = newStore();
    await store.save(baseTimeRecord);
    const parsed = JSON.parse(await store.exportJSON()) as ExportEnvelope;
    expect(parsed.app).toBe("renjing-xlr");
    expect(parsed.formatVersion).toBe(1);
    expect(parsed.records).toHaveLength(1);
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
});
