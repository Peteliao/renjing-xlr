import type { EntropyReport } from "../core/entropy/types";

export type DayBoundary = "00:00" | "23:00";

export interface LunarSnapshot {
  year: number;
  month: number;
  isLeap: boolean;
  day: number;
  shichen: number;
}

export interface RecordBase {
  schemaVersion: 2;
  id: string;
  /** ISO UTC 时间戳 */
  anchor: string;
  /** IANA 时区标识 */
  timezone: string;
  ruleId: string;
  dayBoundary: DayBoundary;
  lunar: LunarSnapshot;
  inputs: [number, number, number];
  /** 仅存下标 0–5 */
  palaces: [number, number, number];
  timePalaces?: [number, number, number];
  entropy?: EntropyReport;
  question?: string;
  /** 仅由导入流程写入的轻量来源标记；导出备份时保留。 */
  imported?: true;
}

export type DivinationRecord =
  | (RecordBase & { mode: "time"; numberSource?: undefined })
  | (RecordBase & { mode: "numbers"; numberSource: "entropy" | "manual" });
