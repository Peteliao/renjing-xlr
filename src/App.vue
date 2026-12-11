<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import CalmPanel from "./components/CalmPanel.vue";
import CollectStage from "./components/CollectStage.vue";
import HandStage from "./components/HandStage.vue";
import HelpDialog from "./components/HelpDialog.vue";
import HistoryPanel from "./components/HistoryPanel.vue";
import ResultPanel from "./components/ResultPanel.vue";
import SealCard from "./components/SealCard.vue";
import { lunarOf } from "./core/calendar/lunarOf";
import { shichenOf } from "./core/calendar/shichen";
import { RULE_XIAOLIU_V1 } from "./core/divination/rules";
import type { DayBoundary, DivinationRecord } from "./types/domain";
import { sealJudgement } from "./ui/present";
import { toRequest, useDivination, type DivineMode } from "./ui/useDivination";

const {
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
  removeRecord,
  exportRecords,
  importRecords,
} = useDivination();

const brandMark = `${import.meta.env.BASE_URL}标徽.svg`;
const tab = ref<"divine" | "history">("divine");
const mode = ref<DivineMode>("entropy");
const dayBoundary = ref<DayBoundary>("00:00");
const question = ref("");
const saveQuestion = ref(false);
const manualNumbers = ref<[string, string, string]>(["", "", ""]);
const selected = ref<DivinationRecord | undefined>();
const now = ref(new Date());
const resultRef = ref<HTMLElement | null>(null);

const lunar = computed(() => {
  const date = now.value;
  return { ...lunarOf(date, dayBoundary.value), shichen: shichenOf(date.getHours()) };
});

const fingerInputs = computed<[number, number, number]>(() => record.value?.inputs ?? [1, 1, 1]);
const stageSeal = computed(() => (record.value ? sealJudgement(record.value) : undefined));

function restart(): void {
  reset();
  window.scrollTo({ top: 0, behavior: reducedMotion.value ? "auto" : "smooth" });
}

function restartFromHistory(): void {
  tab.value = "divine";
  restart();
}

function submit(): void {
  void start(
    toRequest({
      mode: mode.value,
      manualNumbers: manualNumbers.value,
      dayBoundary: dayBoundary.value,
      question: question.value,
      saveQuestion: saveQuestion.value,
    }),
  );
}

async function onRemove(id: string): Promise<void> {
  if (selected.value?.id === id) selected.value = undefined;
  await removeRecord(id);
}

watch(phase, async (value) => {
  if (value !== "done") return;
  await nextTick();
  resultRef.value?.focus();
});

let ticker: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  ticker = setInterval(() => {
    now.value = new Date();
  }, 30_000);
});

onBeforeUnmount(() => {
  if (ticker !== undefined) clearInterval(ticker);
});
</script>

<template>
  <main class="app">
    <header class="app__head">
      <img
        class="app__mark"
        :src="brandMark"
        alt=""
        width="240"
        height="240"
      >
      <div class="app__brand">
        <h1 class="app__title">
          壬境
        </h1>
        <p class="app__sub">
          · 小六壬环境起课
        </p>
      </div>
    </header>

    <div class="topbar">
      <nav
        class="tabs"
        aria-label="视图切换"
      >
        <button
          class="tabs__btn"
          :class="{ 'tabs__btn--on': tab === 'divine' }"
          type="button"
          :aria-pressed="tab === 'divine'"
          @click="tab = 'divine'"
        >
          起课
        </button>
        <button
          class="tabs__btn"
          :class="{ 'tabs__btn--on': tab === 'history' }"
          type="button"
          :aria-pressed="tab === 'history'"
          @click="tab = 'history'"
        >
          历史（{{ history.length }}）
        </button>
      </nav>
      <HelpDialog />
    </div>

    <p
      class="live"
      role="status"
      aria-live="polite"
    >
      {{ message }}
    </p>
    <p
      v-if="error"
      class="alert"
      role="alert"
    >
      {{ error }}
    </p>

    <template v-if="tab === 'divine'">
      <CalmPanel
        v-if="phase === 'idle'"
        :lunar="lunar"
        :day-boundary="dayBoundary"
        :mode="mode"
        :question="question"
        :save-question="saveQuestion"
        :manual-numbers="manualNumbers"
        :busy="running"
        :interaction="interaction"
        @update:day-boundary="dayBoundary = $event"
        @update:mode="mode = $event"
        @update:question="question = $event"
        @update:save-question="saveQuestion = $event"
        @update:manual-numbers="manualNumbers = $event"
        @start="submit"
        @hold-commit="submit"
      />
      <CollectStage
        v-else-if="phase === 'collecting'"
        :skipped="skipped"
        :persisting="persisting"
        @skip="skipAnimation"
        @cancel="cancel"
      />
      <div
        v-else-if="phase === 'finger'"
        class="workbench"
      >
        <HandStage
          :steps="steps"
          :index="stepIndex"
          :inputs="fingerInputs"
          @skip="skipAnimation"
        />
        <SealCard
          v-if="record && stageSeal"
          :record="record"
          :judgement="stageSeal"
          locked
        />
      </div>
      <div
        v-else-if="record"
        ref="resultRef"
        class="result-wrap"
        tabindex="-1"
      >
        <ResultPanel
          :record="record"
          :saved="saved"
          :save-error="saveError"
          :start-open="skipped || reducedMotion"
          @restart="restart"
        />
      </div>
    </template>

    <template v-else>
      <HistoryPanel
        :records="history"
        :error="historyError"
        :export-records="exportRecords"
        :import-records="importRecords"
        @select="selected = $event"
        @remove="onRemove"
      />
      <div
        v-if="selected"
        class="result-wrap"
        tabindex="-1"
      >
        <ResultPanel
          :record="selected"
          start-open
          @restart="restartFromHistory"
        />
      </div>
    </template>

    <footer class="app__foot">
      <p class="app__note">
        传统文化娱乐参考，不构成医疗、投资、法律等决策依据
      </p>
      <p
        v-if="!RULE_XIAOLIU_V1.verified"
        class="app__warn"
      >
        规则包未核验 · 详见「起课说明」
      </p>
    </footer>
  </main>
</template>
