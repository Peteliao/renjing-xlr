<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { InteractionProvider } from "../core/entropy/InteractionProvider";
import type { DayBoundary, LunarSnapshot } from "../types/domain";
import { lunarText } from "../ui/present";
import { HOLD_THRESHOLD_MS, PressHold } from "../ui/pressHold";
import type { DivineMode } from "../ui/useDivination";
import HandPalm from "./HandPalm.vue";

const props = defineProps<{
  lunar: LunarSnapshot;
  dayBoundary: DayBoundary;
  mode: DivineMode;
  question: string;
  manualNumbers: [string, string, string];
  busy: boolean;
  interaction: InteractionProvider;
}>();

const emit = defineEmits<{
  "update:mode": [value: DivineMode];
  "update:question": [value: string];
  "update:manualNumbers": [value: [string, string, string]];
  start: [];
  holdCommit: [];
}>();

const areaRef = ref<HTMLElement | null>(null);
const holding = ref(false);
// 本地草稿：同一事件循环内连发多个 input（如浏览器自动填充）时不能读陈旧 props，否则会互相覆盖。
const numbers = ref<[string, string, string]>([...props.manualNumbers]);
let detach: (() => void) | undefined;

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
  manual: "自报 1–999 三个整数，便于复现或对照。",
};

const modeHint = computed(() => MODE_HINTS[props.mode]);

const manualValid = computed(() =>
  numbers.value.every((raw) => {
    const n = Number(raw);
    return raw.trim().length > 0 && Number.isSafeInteger(n) && n >= 1 && n <= 999;
  }),
);

const canStart = computed(() => !props.busy && (props.mode !== "manual" || manualValid.value));

function onPointerDown(event: PointerEvent): void {
  if (props.busy || !event.isPrimary || event.button !== 0) return;
  holding.value = true;
  hold.down();
}

function onPointerUp(): void {
  if (hold.up()) holding.value = false;
}

function updateNumber(index: number, value: string): void {
  const next = [...numbers.value] as [string, string, string];
  next[index] = value;
  numbers.value = next;
  emit("update:manualNumbers", next);
}

onMounted(() => {
  if (areaRef.value) detach = props.interaction.attach(areaRef.value);
});

onBeforeUnmount(() => {
  hold.up();
  detach?.();
});
</script>

<template>
  <section class="panel calm">
    <p class="calm__status">
      {{ lunarText(lunar) }} · {{ dayBoundary }} 换日
    </p>

    <div class="calm__grid">
      <div class="calm__col">
        <fieldset class="calm__mode">
          <legend class="visually-hidden">
            起课方式
          </legend>
          <div class="seg">
            <label class="seg__item">
              <input
                class="seg__input"
                type="radio"
                name="mode"
                value="entropy"
                :checked="mode === 'entropy'"
                @change="emit('update:mode', 'entropy')"
              >
              <span class="seg__label">报数起课</span>
            </label>
            <label class="seg__item">
              <input
                class="seg__input"
                type="radio"
                name="mode"
                value="time"
                :checked="mode === 'time'"
                @change="emit('update:mode', 'time')"
              >
              <span class="seg__label">时间起课</span>
            </label>
            <label class="seg__item">
              <input
                class="seg__input"
                type="radio"
                name="mode"
                value="manual"
                :checked="mode === 'manual'"
                @change="emit('update:mode', 'manual')"
              >
              <span class="seg__label">手动报数</span>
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
            手动报数（1–999）
          </legend>
          <label
            v-for="(value, index) in numbers"
            :key="index"
            class="numbers__item"
          >
            <span class="field__label">第 {{ index + 1 }} 数</span>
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
            v-if="!manualValid"
            class="panel__hint numbers__hint"
          >
            请输入 1–999 的整数
          </p>
        </fieldset>

        <div class="calm__question-wrap">
          <input
            class="field__input calm__question"
            type="text"
            maxlength="200"
            placeholder="所问之事（可选）"
            aria-label="所问之事（可选）"
            :value="question"
            @input="emit('update:question', ($event.target as HTMLInputElement).value)"
          >
        </div>

        <div class="calm__start">
          <button
            class="button button--primary calm__start-btn"
            type="button"
            :disabled="!canStart"
            @click="emit('start')"
          >
            即刻起课
          </button>
          <p class="calm__keys">
            聚焦后可按空格 / 回车起课
          </p>
        </div>
      </div>

      <div class="calm__palm">
        <div
          ref="areaRef"
          class="palm"
          :class="{ 'palm--active': holding }"
          @pointerdown="onPointerDown"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
          @pointerleave="onPointerUp"
        >
          <HandPalm charge />
          <div
            class="palm__focus"
            aria-hidden="true"
          >
            <span class="palm__focus-dot" />
            <span>长按聚气</span>
          </div>
        </div>
        <p class="palm__hint">
          按住掌心 {{ HOLD_THRESHOLD_MS / 1000 }} 秒聚气起课，提前松手不起课
        </p>
        <p class="palm__sub">
          触摸与指针时序会作为环境样本参与本次起课
        </p>
      </div>
    </div>
  </section>
</template>
