<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { PALACES } from "../core/divination/palaces";
import type { DivinationRecord } from "../types/domain";
import {
  entropySummary,
  lunarText,
  modeLabel,
  wallClock,
  type SealJudgement,
} from "../ui/present";

const props = defineProps<{
  record: DivinationRecord;
  judgement: SealJudgement;
  /** 跳过动画、减少动效或历史回看时直接展开 */
  startOpen?: boolean;
}>();

const open = ref(props.startOpen === true);
const bodyId = useId();

const clock = computed(() => wallClock(props.record));
const summary = computed(() => (props.record.entropy ? entropySummary(props.record.entropy) : ""));
const timeCompare = computed(() => {
  if (props.record.mode === "time") return "本次即时间起课";
  const palaces = props.record.timePalaces;
  return palaces ? palaces.map((index) => PALACES[index]).join(" → ") : "—";
});
</script>

<template>
  <section
    class="seal"
    :class="{ 'seal--open': open }"
  >
    <header class="seal__head">
      <div>
        <p class="seal__kicker">
          壬境判笺
        </p>
        <p class="seal__headline">
          {{ judgement.headline }}
        </p>
      </div>
      <span
        class="seal__stamp"
        aria-hidden="true"
      >{{ open ? "已启" : "待启" }}</span>
    </header>

    <p
      v-if="!open"
      class="seal__teaser"
    >
      批语已封缄，展笺可见三才脉络与日加时合批。
    </p>

    <button
      class="button seal__toggle"
      type="button"
      :aria-expanded="open"
      :aria-controls="bodyId"
      @click="open = !open"
    >
      {{ open ? "收笺归封" : "展笺见批" }}
    </button>

    <div
      :id="bodyId"
      class="seal__body"
    >
      <div class="seal__body-inner">
        <p class="seal__label">
          三才脉络
        </p>
        <p class="seal__lineage">
          <template
            v-for="(stage, index) in judgement.stages"
            :key="stage.label"
          >
            <span class="seal__stage">{{ stage.label }} {{ stage.name }}（{{ stage.text }}）</span>
            <span
              v-if="index < judgement.stages.length - 1"
              class="seal__arrow"
              aria-hidden="true"
            > → </span>
          </template>
        </p>

        <p class="seal__label">
          日加时合批
        </p>
        <p class="seal__relation">
          {{ judgement.relation }}
        </p>
        <p class="seal__verdict">
          {{ judgement.verdict }}
        </p>
        <p class="seal__summary">
          主落宫总断：{{ judgement.summary }}
        </p>

        <p class="seal__label">
          五维短参（归宿宫）
        </p>
        <ul class="seal__dims">
          <li
            v-for="dimension in judgement.dimensions"
            :key="dimension.key"
            class="seal__dim"
          >
            <p class="seal__dim-label">
              {{ dimension.label }}
            </p>
            <p class="seal__dim-text">
              {{ dimension.text }}
            </p>
          </li>
        </ul>

        <footer class="seal__foot">
          <p>{{ lunarText(record.lunar) }} · 换日口径 {{ record.dayBoundary }}</p>
          <p>入宫三数 {{ record.inputs.join(" · ") }} · {{ modeLabel(record) }}</p>
          <p>时间起课对照 {{ timeCompare }}</p>
          <p>
            起课时刻 {{ clock.text }}（{{ record.timezone }}）
            <span v-if="clock.degraded">· 时区标识无法解析，已按 UTC 显示</span>
          </p>
          <p v-if="record.entropy">
            采集摘要：{{ summary }}
          </p>
          <p>规则版本 {{ record.ruleId }} · 传统文化娱乐参考，不构成医疗、投资、法律等决策依据</p>
        </footer>
      </div>
    </div>
  </section>
</template>
