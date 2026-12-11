<script setup lang="ts">
import { computed } from "vue";
import { palaceName } from "../core/divination/palaces";
import type { HandStep, PalmMark } from "../ui/handPath";
import { t } from "../ui/locale";
import HandPalm from "./HandPalm.vue";

const props = withDefaults(
  defineProps<{
    steps: HandStep[];
    index: number;
    inputs: [number, number, number];
    palaceCount?: 6 | 9;
  }>(),
  { palaceCount: 6 },
);

const emit = defineEmits<{ skip: [] }>();

const revealed = computed(() => props.steps.slice(0, props.index));
const current = computed<HandStep | undefined>(() => revealed.value.at(-1));
const lit = computed(() => revealed.value.map((step) => step.palace));
const marks = computed<PalmMark[]>(() =>
  revealed.value
    .filter((step) => step.landing)
    .map((step) => ({ palace: step.palace, order: step.round + 1 })),
);
const finished = computed(() => props.index >= props.steps.length);
const finalPalace = computed<number | null>(() =>
  finished.value ? (props.steps.at(-1)?.palace ?? null) : null,
);
</script>

<template>
  <section class="panel panel--stage">
    <h2 class="panel__title">
      {{ t("掐指") }}
    </h2>
    <div
      class="stage__rounds"
      aria-hidden="true"
    >
      <span
        v-for="(label, roundIndex) in ['初', '中', '终']"
        :key="label"
        class="stage__round"
        :class="{
          'stage__round--on': current && current.round >= roundIndex,
          'stage__round--now': current && current.round === roundIndex,
        }"
      >{{ t(label) }}</span>
    </div>
    <p class="panel__line">
      <template v-if="current">
        {{ t("第") }} {{ current.round + 1 }} {{ t("数") }} {{ inputs[current.round] }} · {{ t("落宫") }} {{ t(palaceName(current.palace, palaceCount)) }}
      </template>
      <template v-else>
        {{ t("起手") }}
      </template>
    </p>
    <div class="palm palm--stage">
      <HandPalm
        :lit="lit"
        :now="current?.palace ?? null"
        :marks="marks"
        :final="finalPalace"
        :palace-count="palaceCount"
      />
    </div>
    <div class="stage__actions">
      <button
        class="button"
        type="button"
        @click="emit('skip')"
      >
        {{ t("跳过动画") }}
      </button>
    </div>
  </section>
</template>
