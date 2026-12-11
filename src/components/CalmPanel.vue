<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { InteractionProvider } from "../core/entropy/InteractionProvider";
import type { DayBoundary, LunarSnapshot } from "../types/domain";
import { lunarText } from "../ui/present";
import { HOLD_THRESHOLD_MS, PressHold } from "../ui/pressHold";
import { t } from "../ui/locale";
import type { DivineMode } from "../ui/useDivination";
import HandPalm from "./HandPalm.vue";

const props = withDefaults(
  defineProps<{
    lunar: LunarSnapshot;
    dayBoundary: DayBoundary;
    mode: DivineMode;
    question: string;
    manualNumbers: [string, string, string];
    busy: boolean;
    interaction: InteractionProvider;
    /** 当前掌诀体系；切换只影响新起的一课 */
    system?: "six" | "nine";
  }>(),
  { system: "six" },
);

const emit = defineEmits<{
  "update:mode": [value: DivineMode];
  "update:question": [value: string];
  "update:manualNumbers": [value: [string, string, string]];
  "update:system": [value: "six" | "nine"];
  start: [];
  holdCommit: [];
  invalidManual: [];
}>();

const areaRef = ref<HTMLElement | null>(null);
const holding = ref(false);
const holdNotice = ref(false);
// 本地草稿：同一事件循环内连发多个 input（如浏览器自动填充）时不能读陈旧 props，否则会互相覆盖。
const numbers = ref<[string, string, string]>([...props.manualNumbers]);
let detach: (() => void) | undefined;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

watch(
  () => props.manualNumbers,
  (value) => {
    numbers.value = [...value];
  },
);

const hold = new PressHold({
  thresholdMs: HOLD_THRESHOLD_MS,
  onCommit: () => {
    holding.value = false;
    emit("holdCommit");
  },
});

const MODE_HINTS: Record<DivineMode, string> = {
  entropy: "由触摸与时序采样生成三数，同一刻也可不同课。",
  time: "按当下时辰与农历推算，同一时辰结果固定。",
  manual: "自报 1–999 三个整数，再按掌或点按钮起课。",
};

const modeHint = computed(() => t(MODE_HINTS[props.mode]));
const manualNumbersValid = computed(() =>
  numbers.value.every(
    (value) =>
      value.trim().length > 0 &&
      Number.isSafeInteger(Number(value)) &&
      Number(value) >= 1 &&
      Number(value) <= 999,
  ),
);
const valid = computed(() => props.mode !== "manual" || manualNumbersValid.value);
const canStart = computed(() => !props.busy && valid.value);

/** 唯一的起课前置校验：三路入口共用，不合法时就地提示并阻止长按聚力。 */
function guardStart(): boolean {
  holdNotice.value = false;
  if (canStart.value) return true;
  holdNotice.value = true;
  if (noticeTimer !== undefined) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    holdNotice.value = false;
    noticeTimer = undefined;
  }, 2400);
  emit("invalidManual");
  return false;
}

function requestStart(): void {
  if (guardStart()) emit("start");
}

function onPointerDown(event: PointerEvent): void {
  if (!event.isPrimary || event.button !== 0) return;
  if (!guardStart()) return;
  holding.value = hold.setSource(event.pointerId, canStart.value);
}

function onPointerUp(event: PointerEvent): void {
  if (hold.up(event.pointerId)) holding.value = false;
}

function cancelPress(): void {
  hold.cancel();
  holding.value = false;
}

function changeMode(value: DivineMode): void {
  cancelPress();
  emit("update:mode", value);
}

function updateNumber(index: number, value: string): void {
  cancelPress();
  const next = [...numbers.value] as [string, string, string];
  next[index] = value;
  numbers.value = next;
  emit("update:manualNumbers", next);
}

onMounted(() => {
  if (areaRef.value) detach = props.interaction.attach(areaRef.value);
  window.addEventListener("blur", cancelPress);
});

onBeforeUnmount(() => {
  cancelPress();
  if (noticeTimer !== undefined) clearTimeout(noticeTimer);
  detach?.();
  window.removeEventListener("blur", cancelPress);
});
</script>

<template>
  <section class="panel calm">
    <div class="calm__topline">
      <p class="calm__status">
        {{ lunarText(lunar) }} · {{ dayBoundary }} {{ t("换日") }}
      </p>
      <fieldset class="calm__system">
        <legend class="visually-hidden">
          {{ t("掌诀体系") }}
        </legend>
        <button
          class="calm__system-btn"
          :class="{ 'calm__system-btn--on': system === 'six' }"
          type="button"
          :aria-pressed="system === 'six'"
          @click="emit('update:system', 'six')"
        >
          {{ t("传统六神") }}
        </button>
        <button
          class="calm__system-btn"
          :class="{ 'calm__system-btn--on': system === 'nine' }"
          type="button"
          :aria-pressed="system === 'nine'"
          @click="emit('update:system', 'nine')"
        >
          {{ t("九神九宫") }}
        </button>
      </fieldset>
    </div>

    <div class="calm__question-wrap">
      <label
        class="calm__question-label"
        for="calm-question"
      >{{ t("所问之事（可选）") }}</label>
      <input
        id="calm-question"
        class="field__input calm__question"
        type="text"
        maxlength="200"
        :placeholder="t('写下此刻所问（可留空）')"
        :value="question"
        @input="emit('update:question', ($event.target as HTMLInputElement).value)"
      >
    </div>

    <div class="calm__grid">
      <div class="calm__col">
        <fieldset class="calm__mode">
          <legend class="visually-hidden">
            {{ t("起课方式") }}
          </legend>
          <div class="seg">
            <label class="seg__item">
              <input
                class="seg__input"
                type="radio"
                name="mode"
                value="entropy"
                :checked="mode === 'entropy'"
                @change="changeMode('entropy')"
              >
              <span class="seg__label">{{ t("报数起课") }}</span>
            </label>
            <label class="seg__item">
              <input
                class="seg__input"
                type="radio"
                name="mode"
                value="time"
                :checked="mode === 'time'"
                @change="changeMode('time')"
              >
              <span class="seg__label">{{ t("时间起课") }}</span>
            </label>
            <label class="seg__item">
              <input
                class="seg__input"
                type="radio"
                name="mode"
                value="manual"
                :checked="mode === 'manual'"
                @change="changeMode('manual')"
              >
              <span class="seg__label">{{ t("手动报数") }}</span>
            </label>
          </div>
          <p class="calm__mode-hint">
            {{ modeHint }}
          </p>
        </fieldset>

        <fieldset
          v-if="mode === 'manual'"
          class="numbers calm__numbers"
        >
          <legend class="numbers__legend">
            {{ t("手动报数（1–999）") }}
          </legend>
          <label
            v-for="(value, index) in numbers"
            :key="index"
            class="numbers__item"
          >
            <span class="field__label">{{ t("第") }} {{ index + 1 }} {{ t("数") }}</span>
            <input
              class="field__input numbers__input"
              type="number"
              inputmode="numeric"
              min="1"
              max="999"
              step="1"
              :value="value"
              @input="updateNumber(index, ($event.target as HTMLInputElement).value)"
            >
          </label>
          <p
            v-if="!manualNumbersValid"
            class="panel__hint numbers__hint"
          >
            {{ t("请输入 1–999 的整数") }}
          </p>
        </fieldset>
      </div>

      <div class="calm__palm">
        <div
          ref="areaRef"
          class="palm"
          :class="{ 'palm--active': holding, 'palm--blocked': !valid }"
          @pointerdown="onPointerDown"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @pointerleave="onPointerUp"
        >
          <HandPalm
            charge
            :palace-count="system === 'nine' ? 9 : 6"
          />
          <div
            class="palm__focus"
            aria-hidden="true"
          >
            <span class="palm__focus-ring" />
            <span>{{ t("长按聚气") }}</span>
          </div>
        </div>
        <p
          v-if="holdNotice"
          class="calm__hold-notice"
          role="alert"
        >
          {{ t("请先填写三个有效的 1–999 整数，再长按聚力") }}
        </p>
        <p class="palm__hint">
          {{ t("按住掌心") }} {{ HOLD_THRESHOLD_MS / 1000 }} {{ t("秒聚气起课，提前松手不起课") }}
        </p>
        <p class="palm__sub">
          {{ t("触摸与指针时序会作为环境样本参与本次起课") }}
        </p>
      </div>
    </div>

    <div class="calm__start">
      <button
        class="button button--primary calm__start-btn"
        type="button"
        :disabled="!canStart"
        @click="requestStart"
      >
        {{ t("即刻起课") }}
      </button>
      <p
        v-if="!manualNumbersValid && mode === 'manual'"
        class="panel__hint calm__start-hint"
      >
        {{ t("请先填写三个有效的 1–999 整数") }}
      </p>
      <p class="calm__keys">
        {{ t("聚焦后可按空格 / 回车起课") }}
      </p>
    </div>
  </section>
</template>
