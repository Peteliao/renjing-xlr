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
  saveQuestion: boolean;
  manualNumbers: [string, string, string];
  busy: boolean;
  interaction: InteractionProvider;
}>();

const emit = defineEmits<{
  "update:dayBoundary": [value: DayBoundary];
  "update:mode": [value: DivineMode];
  "update:question": [value: string];
  "update:saveQuestion": [value: boolean];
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

/** 掌心「起课」按钮自带点击语义，不参与按住计时与交互采样。 */
function onGoPointerDown(event: PointerEvent): void {
  event.stopPropagation();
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
  <section class="panel">
    <h2 class="panel__title">
      静心
    </h2>
    <p class="panel__line">
      {{ lunarText(lunar) }} · 换日口径 {{ dayBoundary }}
    </p>

    <label class="field">
      <span class="field__label">所问之事（可选）</span>
      <input
        class="field__input"
        type="text"
        maxlength="200"
        :value="question"
        @input="emit('update:question', ($event.target as HTMLInputElement).value)"
      >
    </label>
    <label class="check">
      <input
        type="checkbox"
        :checked="saveQuestion"
        @change="emit('update:saveQuestion', ($event.target as HTMLInputElement).checked)"
      >
      <span>把问题文本存入本机记录（默认不存）</span>
    </label>

    <label class="field">
      <span class="field__label">换日口径</span>
      <select
        class="field__input"
        :value="dayBoundary"
        @change="emit('update:dayBoundary', ($event.target as HTMLSelectElement).value as DayBoundary)"
      >
        <option value="00:00">
          00:00（午夜换日）
        </option>
        <option value="23:00">
          23:00（子初换日）
        </option>
      </select>
    </label>

    <fieldset class="modes">
      <legend class="modes__legend">
        起课方式
      </legend>
      <label class="modes__item">
        <input
          type="radio"
          name="mode"
          value="entropy"
          :checked="mode === 'entropy'"
          @change="emit('update:mode', 'entropy')"
        >
        <span>报数起课（环境熵）</span>
      </label>
      <label class="modes__item">
        <input
          type="radio"
          name="mode"
          value="time"
          :checked="mode === 'time'"
          @change="emit('update:mode', 'time')"
        >
        <span>时间起课</span>
      </label>
      <label class="modes__item">
        <input
          type="radio"
          name="mode"
          value="manual"
          :checked="mode === 'manual'"
          @change="emit('update:mode', 'manual')"
        >
        <span>手动报数</span>
      </label>
    </fieldset>

    <div
      v-if="mode === 'manual'"
      class="numbers"
    >
      <label
        v-for="(value, index) in numbers"
        :key="index"
        class="field field--inline"
      >
        <span class="field__label">第 {{ index + 1 }} 数</span>
        <input
          class="field__input"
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
        class="panel__hint"
      >
        请输入 1–999 的整数
      </p>
    </div>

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
      <button
        class="palm__go"
        type="button"
        :disabled="!canStart"
        @pointerdown="onGoPointerDown"
        @click="emit('start')"
      >
        起课
      </button>
    </div>
    <p class="palm__hint">
      按住掌心 {{ HOLD_THRESHOLD_MS / 1000 }} 秒起课，提前松手不起课；也可直接点掌心「起课」
    </p>
    <p class="palm__sub">
      触摸与指针时序会作为环境样本参与本次起课
    </p>
  </section>
</template>
