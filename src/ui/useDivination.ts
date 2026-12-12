import { onMounted, onScopeDispose, ref } from "vue";
import { systemClock } from "../core/calendar/Clock";
import { CameraShotProvider } from "../core/entropy/CameraShotProvider";
import { CryptoUnavailableError } from "../core/entropy/errors";
import { EntropyManager } from "../core/entropy/EntropyManager";
import { InteractionProvider } from "../core/entropy/InteractionProvider";
import { PerformanceProvider } from "../core/entropy/PerformanceProvider";
import type { EntropyProvider } from "../core/entropy/types";
import { DivinationService, type DivineRequest } from "../core/service/DivinationService";
import { DEFAULT_RULE_PACK, findRulePack, palaceCountOf, type RulePack } from "../core/divination/rules";
import {
  HistoryStore,
  type ImportPlan,
  type ImportProgress,
  type ImportSummary,
} from "../storage/HistoryStore";
import type { DayBoundary, DivinationRecord } from "../types/domain";
import { cameraNoiseEnabled } from "./cameraNoise";
import { handPlan, stepIntervalMs, type HandStep } from "./handPath";

export type Phase = "idle" | "collecting" | "finger" | "done";
export type DivineMode = "time" | "entropy" | "manual";

export interface DivineForm {
  mode: DivineMode;
  manualNumbers: [string, string, string];
  dayBoundary: DayBoundary;
  question: string;
  saveQuestion: boolean;
}

/** 界面表单 → 服务层请求；非法手动报数交由服务层抛 RangeError。 */
export function toRequest(form: DivineForm): DivineRequest {
  const base = {
    dayBoundary: form.dayBoundary,
    question: form.question,
    saveQuestion: form.saveQuestion,
  };
  if (form.mode === "time") return { ...base, mode: "time" };
  if (form.mode === "manual") {
    return {
      ...base,
      mode: "numbers",
      manualNumbers: form.manualNumbers.map(Number) as [number, number, number],
    };
  }
  return { ...base, mode: "numbers" };
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/** 开关关闭时根本不构造摄像头源：本次采集既不调用摄像头 API，报告也与基线完全一致。 */
export function auxiliaryProviders(
  cameraEnabled: boolean,
  interaction: InteractionProvider,
): EntropyProvider[] {
  const providers: EntropyProvider[] = [interaction, new PerformanceProvider()];
  return cameraEnabled ? [...providers, new CameraShotProvider()] : providers;
}

/**
 * 界面编排：提交瞬间调用 divine() 锁定时间锚点，采集窗口与动画解耦——
 * 动画是否播放、是否被跳过都不影响采集与服务层行为。
 */
export function useDivination() {
  const interaction = new InteractionProvider();
  const entropy = new EntropyManager({
    auxiliary: () => auxiliaryProviders(cameraNoiseEnabled.value, interaction),
  });
  const store = new HistoryStore();
  const service = new DivinationService(systemClock, entropy, store);

  const phase = ref<Phase>("idle");
  const running = ref(false);
  /** 采集已完成、正在持久化写入：此时不可再取消，UI 须禁用取消按钮。 */
  const persisting = ref(false);
  const record = ref<DivinationRecord | undefined>();
  const saved = ref(false);
  const saveError = ref<string | undefined>();
  const error = ref<string | undefined>();
  const message = ref("");
  const steps = ref<HandStep[]>([]);
  const stepIndex = ref(0);
  const reducedMotion = ref(false);
  const skipped = ref(false);
  const history = ref<DivinationRecord[]>([]);
  const historyError = ref<string | undefined>();

  let controller: AbortController | undefined;
  let fingerTimer: ReturnType<typeof setInterval> | undefined;
  let skipRequested = false;
  let mediaQuery: MediaQueryList | undefined;

  function stopFinger(): void {
    if (fingerTimer !== undefined) {
      clearInterval(fingerTimer);
      fingerTimer = undefined;
    }
  }

  function finish(): void {
    stopFinger();
    stepIndex.value = steps.value.length;
    phase.value = "done";
    message.value = "结果已出";
  }

  function startFinger(target: DivinationRecord): void {
    const pack = findRulePack(target.ruleId);
    const plan = handPlan(target.inputs, pack ? palaceCountOf(pack) : 6);
    steps.value = plan.steps;
    stepIndex.value = 0;
    phase.value = "finger";
    message.value = "正在掐指推演";
    stopFinger();
    fingerTimer = setInterval(() => {
      if (stepIndex.value >= steps.value.length) {
        finish();
        return;
      }
      stepIndex.value += 1;
    }, stepIntervalMs(plan.steps.length));
  }

  async function start(req: DivineRequest, rules: RulePack = DEFAULT_RULE_PACK): Promise<void> {
    if (running.value) return;

    running.value = true;
    error.value = undefined;
    saveError.value = undefined;
    record.value = undefined;
    steps.value = [];
    stepIndex.value = 0;
    skipRequested = false;
    skipped.value = false;
    persisting.value = false;

    const collecting = req.mode === "numbers" && !req.manualNumbers;
    phase.value = collecting ? "collecting" : "idle";
    message.value = collecting
      ? cameraNoiseEnabled.value
        ? "正在合并当下样本 · 轻覆镜头留一点微光，采完即止"
        : "正在合并当下样本"
      : "";

    controller = new AbortController();
    try {
      const outcome = await service.divine(
        {
          ...req,
          signal: controller.signal,
          onPersistStart: () => {
            persisting.value = true;
          },
        },
        rules,
      );
      record.value = outcome.record;
      saved.value = outcome.saved;
      saveError.value = outcome.saveError;
      void refreshHistory();

      if (skipRequested || reducedMotion.value) finish();
      else startFinger(outcome.record);
    } catch (err) {
      phase.value = "idle";
      message.value = "";
      if (isAbort(err)) {
        error.value = "已取消，本次未起课";
      } else if (err instanceof CryptoUnavailableError) {
        error.value = "基础随机数不可用，请改用时间起课或手动报数";
      } else if (err instanceof RangeError) {
        error.value = "报数须为 1–999 的整数";
      } else {
        error.value = err instanceof Error ? err.message : String(err);
      }
    } finally {
      controller = undefined;
      persisting.value = false;
      running.value = false;
    }
  }

  /**
   * 取消：采集完成提交前取消不入库；进入持久化写入后不再中止。
   * 动画阶段取消仅结束动画。
   */
  function cancel(): void {
    if (persisting.value) return;
    if (running.value) controller?.abort();
    else if (phase.value === "finger") finish();
  }

  /** 跳过动画：不影响采集与服务层行为。 */
  function skipAnimation(): void {
    skipRequested = true;
    skipped.value = true;
    if (phase.value === "finger") finish();
  }

  /** 再起一课：仅清理界面态，不动历史记录。 */
  function reset(): void {
    if (running.value) return;
    stopFinger();
    phase.value = "idle";
    record.value = undefined;
    steps.value = [];
    stepIndex.value = 0;
    skipped.value = false;
    saveError.value = undefined;
    error.value = undefined;
    message.value = "";
  }

  async function refreshHistory(): Promise<void> {
    try {
      history.value = await store.list();
      historyError.value = undefined;
    } catch (err) {
      historyError.value = err instanceof Error ? err.message : String(err);
    }
  }

  async function removeRecord(id: string): Promise<void> {
    try {
      await store.remove(id);
      await refreshHistory();
    } catch (err) {
      historyError.value = err instanceof Error ? err.message : String(err);
    }
  }

  function exportRecords(): Promise<string> {
    return store.exportJSON();
  }

  function previewImport(
    text: string,
    onProgress?: (progress: ImportProgress) => void,
  ): Promise<ImportPlan> {
    return store.previewImport(text, { onProgress });
  }

  async function confirmImport(plan: ImportPlan): Promise<ImportSummary> {
    const summary = await store.confirmImport(plan);
    await refreshHistory();
    return summary;
  }

  /** 兼容旧调用：试算并立即导入。 */
  async function importRecords(text: string): Promise<ImportSummary> {
    return confirmImport(await previewImport(text));
  }

  function onVisibilityChange(): void {
    if (document.hidden) cancel();
  }

  function onWindowBlur(): void {
    if (running.value) cancel();
  }

  function onMotionChange(event: MediaQueryListEvent): void {
    reducedMotion.value = event.matches;
    if (event.matches && phase.value === "finger") finish();
  }

  onMounted(() => {
    mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion.value = mediaQuery.matches;
    mediaQuery.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    void refreshHistory();
  });

  onScopeDispose(() => {
    controller?.abort();
    stopFinger();
    mediaQuery?.removeEventListener("change", onMotionChange);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("blur", onWindowBlur);
  });

  return {
    interaction,
    phase,
    running,
    persisting,
    record,
    saved,
    saveError,
    error,
    message,
    steps,
    stepIndex,
    reducedMotion,
    skipped,
    history,
    historyError,
    start,
    cancel,
    skipAnimation,
    reset,
    refreshHistory,
    removeRecord,
    exportRecords,
    previewImport,
    confirmImport,
    importRecords,
  };
}
