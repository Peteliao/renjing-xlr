import type { DivinationRecord } from "../types/domain";
import {
  inspectRecord,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_RECORDS,
  timezoneUnverifiedText,
  validateRecord,
} from "./recordSchema";

export interface HistoryBackend {
  put(record: DivinationRecord): Promise<void>;
  /** 单个 readwrite 事务内批量写入；任一条失败则整批回滚。 */
  putMany(records: readonly DivinationRecord[]): Promise<void>;
  get(id: string): Promise<DivinationRecord | undefined>;
  getAll(): Promise<DivinationRecord[]>;
  delete(id: string): Promise<void>;
}

export interface ExportEnvelope {
  app: "renjing-xlr";
  formatVersion: 1;
  /** 新增字段；旧备份没有也可正常导入。 */
  appVersion?: string;
  exportedAt: string;
  records: DivinationRecord[];
}

export interface ImportRejection {
  index: number;
  id?: string;
  reason: string;
  timezoneUnverified?: boolean;
}

export interface ImportSummary {
  imported: number;
  duplicates: number;
  rejected: ImportRejection[];
  /** 原时区在当前设备无法核验时间依据、但其余校验通过的条数。 */
  timezoneUnverified: number;
}

export interface ImportPlan {
  summary: ImportSummary;
  /** 试算得到的待写入记录；confirmImport 只写入这批已校验对象。 */
  accepted: DivinationRecord[];
}

export interface ImportProgress {
  processed: number;
  total: number;
}

export interface ImportOptions {
  /** 每处理一段即向 UI 汇报进度，同时让出事件循环避免长任务卡界面。 */
  onProgress?: (progress: ImportProgress) => void;
  yieldEvery?: number;
}

export const APP_VERSION = __APP_VERSION__;

export class ImportError extends Error {
  override readonly name = "ImportError";
}

export interface HistoryStoreOptions {
  backend?: HistoryBackend;
  dbName?: string;
}

const DB_NAME = "xiaoliuren";
const STORE_NAME = "records";
const DB_VERSION = 1;

export class IndexedDbBackend implements HistoryBackend {
  private db: Promise<IDBDatabase> | undefined;

  constructor(private readonly dbName: string = DB_NAME) {}

  async put(record: DivinationRecord): Promise<void> {
    await this.run("readwrite", (store) => store.put(record));
  }

  async putMany(records: readonly DivinationRecord[]): Promise<void> {
    if (records.length === 0) return;
    const db = await this.open();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      for (const record of records) store.put(record);
      // 任一 put 请求失败会中止整个 readwrite 事务，已排队的写入一并回滚。
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB 事务失败"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB 事务中止"));
    });
  }

  async get(id: string): Promise<DivinationRecord | undefined> {
    return this.run<DivinationRecord | undefined>("readonly", (store) => store.get(id));
  }

  async getAll(): Promise<DivinationRecord[]> {
    return this.run<DivinationRecord[]>("readonly", (store) => store.getAll());
  }

  async delete(id: string): Promise<void> {
    await this.run("readwrite", (store) => store.delete(id));
  }

  private open(): Promise<IDBDatabase> {
    if (!this.db) {
      const opening = new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
          reject(new Error("IndexedDB 不可用"));
          return;
        }
        const request = indexedDB.open(this.dbName, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: "id" });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("IndexedDB 打开失败"));
        request.onblocked = () => reject(new Error("IndexedDB 被阻塞"));
      });
      this.db = opening;
      opening.catch(() => {
        if (this.db === opening) this.db = undefined;
      });
    }
    return this.db;
  }

  private async run<T>(
    mode: IDBTransactionMode,
    build: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const request = build(tx.objectStore(STORE_NAME));
      request.onerror = () => reject(request.error ?? new Error("IndexedDB 请求失败"));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB 事务失败"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB 事务中止"));
    });
  }
}

export class HistoryStore {
  private readonly backend: HistoryBackend;
  private persistenceRequested = false;

  constructor(options: HistoryStoreOptions = {}) {
    this.backend = options.backend ?? new IndexedDbBackend(options.dbName ?? DB_NAME);
  }

  async save(record: DivinationRecord): Promise<void> {
    const validated = validateRecord(record);
    await this.backend.put(validated);
    await this.requestPersistence();
  }

  async list(): Promise<DivinationRecord[]> {
    const records = await this.backend.getAll();
    return records.sort(
      (a, b) =>
        Date.parse(b.anchor) - Date.parse(a.anchor) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
  }

  async get(id: string): Promise<DivinationRecord | undefined> {
    return this.backend.get(id);
  }

  async remove(id: string): Promise<void> {
    await this.backend.delete(id);
  }

  async exportJSON(): Promise<string> {
    const envelope: ExportEnvelope = {
      app: "renjing-xlr",
      formatVersion: 1,
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      records: await this.list(),
    };
    return JSON.stringify(envelope);
  }

  /**
   * 纯试算：只做解析、校验、去重与统计，绝不写入。
   * 整包拒绝仅限信封、解析、体积与条数问题；单条记录不合格时记入 rejected。
   */
  async previewImport(text: string, options: ImportOptions = {}): Promise<ImportPlan> {
    if (typeof text !== "string") throw new ImportError("导入内容必须是字符串");
    if (text.length > MAX_IMPORT_BYTES) {
      throw new ImportError(`导入文件超过 ${MAX_IMPORT_BYTES} 字节上限`);
    }
    if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) {
      throw new ImportError(`导入文件超过 ${MAX_IMPORT_BYTES} 字节上限`);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new ImportError("JSON 解析失败");
    }

    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new ImportError("导入文件必须是对象");
    }
    const envelope = parsed as Record<string, unknown>;
    if (envelope.formatVersion !== 1) throw new ImportError("formatVersion 必须为 1");
    if (!Array.isArray(envelope.records)) throw new ImportError("records 必须是数组");
    if (envelope.records.length > MAX_IMPORT_RECORDS) {
      throw new ImportError(`记录数超过 ${MAX_IMPORT_RECORDS} 上限`);
    }

    const summary: ImportSummary = {
      imported: 0,
      duplicates: 0,
      rejected: [],
      timezoneUnverified: 0,
    };
    const accepted: DivinationRecord[] = [];
    const seen = new Set<string>();
    const total = envelope.records.length;
    const yieldEvery = Math.max(1, options.yieldEvery ?? 200);
    // 去重基于写入前的当前列表，不边写边查；同 id 冲突保留本地记录。
    const existingIds = new Set((await this.backend.getAll()).map((record) => record.id));

    for (const [index, raw] of envelope.records.entries()) {
      if (index > 0 && index % yieldEvery === 0) {
        options.onProgress?.({ processed: index, total });
        // 让出主线程：大包裹导入时仍可渲染进度、响应取消与滚动。
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      const report = inspectRecord(raw);
      if (!report.record) {
        const rawId = (raw as { id?: unknown } | null)?.id;
        summary.rejected.push({
          index,
          ...(typeof rawId === "string" && rawId.length <= 128 ? { id: rawId } : {}),
          reason: report.reason ?? "记录校验失败",
          ...(report.timezoneUnverified
            ? { timezoneUnverified: true, reason: `${report.reason ?? "记录校验失败"}；${timezoneUnverifiedText(String((raw as { timezone?: unknown } | null)?.timezone ?? ""))}` }
            : {}),
        });
        continue;
      }
      const record = report.record;

      if (seen.has(record.id)) {
        summary.duplicates += 1;
        continue;
      }
      seen.add(record.id);

      if (existingIds.has(record.id)) {
        summary.duplicates += 1;
        continue;
      }
      existingIds.add(record.id);
      accepted.push({ ...record, imported: true });
      if (report.timezoneUnverified) summary.timezoneUnverified += 1;
    }
    options.onProgress?.({ processed: total, total });

    summary.imported = accepted.length;
    return { summary, accepted };
  }

  /** 确认后执行：只写入试算阶段已校验、已去重的记录，单 readwrite 事务原子提交。 */
  async confirmImport(plan: ImportPlan): Promise<ImportSummary> {
    await this.backend.putMany(plan.accepted);
    return plan.summary;
  }

  /** 兼容既有调用：试算后立即确认，行为与原 importJSON 一致。 */
  async importJSON(text: string): Promise<ImportSummary> {
    return this.confirmImport(await this.previewImport(text));
  }

  private async requestPersistence(): Promise<void> {
    if (this.persistenceRequested) return;
    this.persistenceRequested = true;
    try {
      if (typeof navigator !== "undefined") {
        await navigator.storage?.persist?.();
      }
    } catch {
      // 持久化申请失败不影响已写入的数据
    }
  }
}
