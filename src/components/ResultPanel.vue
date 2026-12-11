<script setup lang="ts">
import { computed } from "vue";
import { PALACES } from "../core/divination/palaces";
import type { DivinationRecord } from "../types/domain";
import type { PalmMark } from "../ui/handPath";
import {
  entropyLines,
  entropySummary,
  modeLabel,
  palaceViews,
  rulePackKnown,
  sealJudgement,
  wallClock,
} from "../ui/present";
import HandPalm from "./HandPalm.vue";
import SealCard from "./SealCard.vue";

const props = defineProps<{
  record: DivinationRecord;
  saved?: boolean;
  saveError?: string;
  /** 跳过动画、减少动效或历史回看时批封直接展开 */
  startOpen?: boolean;
}>();

const views = computed(() => palaceViews(props.record));
const known = computed(() => rulePackKnown(props.record));
const judgement = computed(() => sealJudgement(props.record));
const clock = computed(() => wallClock(props.record));
const lines = computed(() => (props.record.entropy ? entropyLines(props.record.entropy) : []));
const summary = computed(() => (props.record.entropy ? entropySummary(props.record.entropy) : ""));
const marks = computed<PalmMark[]>(() =>
  props.record.palaces.map((palace, position) => ({ palace, order: position + 1 })),
);

const timeCompare = computed(() => {
  if (props.record.mode === "time") return "本次即时间起课";
  const palaces = props.record.timePalaces;
  return palaces ? palaces.map((index) => PALACES[index]).join(" → ") : "—";
});
</script>

<template>
  <section class="panel result">
    <h2 class="panel__title">
      结果
    </h2>
    <p class="panel__line">
      {{ modeLabel(record) }} · 入宫三数 {{ record.inputs.join(" · ") }}
    </p>

    <ol class="palaces">
      <li
        v-for="(palace, position) in views"
        :key="position"
        class="palace"
      >
        <p class="palace__name">
          {{ palace.name }}
        </p>
        <p
          v-if="palace.auspice"
          class="palace__meta"
        >
          {{ palace.element }} · {{ palace.auspice }} · {{ palace.deity }}
        </p>
        <p
          v-if="palace.summary"
          class="palace__summary"
        >
          {{ palace.summary }}
        </p>
      </li>
    </ol>

    <div class="palm palm--stage">
      <HandPalm
        :lit="record.palaces"
        :marks="marks"
        :final="record.palaces[2]"
      />
    </div>

    <SealCard
      v-if="judgement"
      :record="record"
      :judgement="judgement"
      :start-open="startOpen"
    />

    <p
      v-if="!known"
      class="panel__hint"
    >
      未知规则包 {{ record.ruleId }}，仅显示落宫名与入宫三数
    </p>

    <dl class="facts">
      <div class="facts__row">
        <dt>时间起课对照</dt>
        <dd>{{ timeCompare }}</dd>
      </div>
      <div class="facts__row">
        <dt>起课时刻</dt>
        <dd>
          {{ clock.text }}（{{ record.timezone }}）
          <span
            v-if="clock.degraded"
            class="facts__note"
          >时区标识无法解析，已按 UTC 显示</span>
        </dd>
      </div>
      <div class="facts__row">
        <dt>规则包</dt>
        <dd>{{ record.ruleId }}</dd>
      </div>
      <div class="facts__row">
        <dt>换日口径</dt>
        <dd>{{ record.dayBoundary }}</dd>
      </div>
      <div
        v-if="record.question"
        class="facts__row"
      >
        <dt>所问之事</dt>
        <dd>{{ record.question }}</dd>
      </div>
    </dl>

    <div
      v-if="record.entropy"
      class="entropy"
    >
      <h3 class="entropy__title">
        采样状态
      </h3>
      <p class="entropy__summary">
        {{ summary }}
      </p>
      <ul class="entropy__list">
        <li
          v-for="line in lines"
          :key="line.name"
          class="entropy__item"
        >
          <span class="entropy__name">{{ line.label }}</span>
          <span class="entropy__text">{{ line.text }}</span>
        </li>
      </ul>
    </div>

    <p
      v-if="saved === false"
      class="panel__hint"
    >
      未能写入本机记录：{{ saveError }}
    </p>
  </section>
</template>
