import type { HistoryStore } from "../../storage/HistoryStore";
import type { DayBoundary, DivinationRecord } from "../../types/domain";
import type { Clock } from "../calendar/Clock";
import { lunarOf } from "../calendar/lunarOf";
import { shichenOf } from "../calendar/shichen";
import { chant, chantByTime } from "../divination/chant";
import { DEFAULT_RULE_PACK, palaceCountOf, type RulePack } from "../divination/rules";
import { DEFAULT_COLLECT_TIMEOUT_MS, EntropyManager } from "../entropy/EntropyManager";
import { byteStream } from "../random/byteStream";
import { mix } from "../random/mix";
import { newId } from "../random/newId";
import { uniform } from "../random/uniform";

export interface DivineRequest {
  mode: "time" | "numbers";
  manualNumbers?: [number, number, number];
  dayBoundary?: DayBoundary;
  question?: string;
  saveQuestion?: boolean;
  /** 页面销毁、切后台或用户点击取消 */
  signal?: AbortSignal;
  /** 采集完成、进入持久化写入前触发；此后取消不再中止 */
  onPersistStart?: () => void;
}

export interface DivineOutcome {
  record: DivinationRecord;
  saved: boolean;
  saveError?: string;
}

export class DivinationService {
  private busy = false;

  constructor(
    private readonly clock: Clock,
    private readonly entropy: EntropyManager,
    private readonly store: HistoryStore,
  ) {}

  async divine(req: DivineRequest, rules: RulePack = DEFAULT_RULE_PACK): Promise<DivineOutcome> {
    if (this.busy) throw new Error("busy");
    if (req.signal?.aborted) throw new DOMException("Aborted", "AbortError");
    this.busy = true;
    try {
      const dayBoundary = req.dayBoundary ?? "00:00";
      const anchor = this.clock.now();
      const anchorISO = anchor.toISOString();
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const lunarDate = lunarOf(anchor, dayBoundary);
      const shichen = shichenOf(anchor.getHours());
      const palaceCount = palaceCountOf(rules);
      const byTime = chantByTime(lunarDate.month, lunarDate.day, shichen, palaceCount);

      let record: DivinationRecord;
      const base = {
        schemaVersion: 2 as const,
        id: newId(),
        anchor: anchorISO,
        timezone,
        ruleId: rules.id,
        dayBoundary,
        lunar: { ...lunarDate, shichen },
        ...(req.saveQuestion && req.question ? { question: req.question } : {}),
      };

      if (req.mode === "time") {
        record = { ...base, mode: "time", inputs: [lunarDate.month, lunarDate.day, shichen], palaces: byTime };
      } else if (req.manualNumbers) {
        const nums = req.manualNumbers;
        for (const n of nums) {
          if (!Number.isSafeInteger(n) || n < 1 || n > 999) throw new RangeError("invalid manual number");
        }
        record = {
          ...base,
          mode: "numbers",
          numberSource: "manual",
          inputs: nums,
          palaces: chant(...nums, palaceCount),
          timePalaces: byTime,
        };
      } else {
        const env = await this.entropy.collect({
          timeoutMs: DEFAULT_COLLECT_TIMEOUT_MS,
          signal: req.signal,
        });
        const stream = byteStream(mix(anchorISO, env.csprng, env.used));
        const nums = [0, 1, 2].map(() => uniform(stream, 36) + 1) as [number, number, number];
        record = {
          ...base,
          mode: "numbers",
          numberSource: "entropy",
          inputs: nums,
          palaces: chant(...nums, palaceCount),
          timePalaces: byTime,
          entropy: env.report,
        };
      }

      if (req.signal?.aborted) throw new DOMException("Aborted", "AbortError");

      // 取消边界：采集完成提交前取消不入库；进入持久化写入后不再中止。
      // 调用方据此禁用取消按钮，写入阶段即使 signal 被 abort 也照常落盘。
      req.onPersistStart?.();
      try {
        await this.store.save(record);
        return { record, saved: true };
      } catch (err) {
        return { record, saved: false, saveError: err instanceof Error ? err.message : "storage failed" };
      }
    } finally {
      this.busy = false;
    }
  }
}
