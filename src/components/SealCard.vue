<script setup lang="ts">
import { computed, ref, useId } from "vue";
import type { DivinationRecord } from "../types/domain";
import { cameraSealNote, lunarText, type SealJudgement } from "../ui/present";
import { t } from "../ui/locale";

const props = defineProps<{
  record: DivinationRecord;
  judgement: SealJudgement;
  /** 跳过动画、减少动效或历史回看时直接展开 */
  startOpen?: boolean;
  /** 掌诀尚未落定：印章保持「待启」，暂不可展笺 */
  locked?: boolean;
}>();

const open = ref(props.startOpen === true && props.locked !== true);
const bodyId = useId();
const headline = computed(() => {
  const [name, ...rest] = props.judgement.headline.split(" · ");
  return { name, meta: rest.join(" · ") };
});
const cameraNote = computed(() => cameraSealNote(props.record.entropy));

</script>

<template>
  <section
    class="seal"
    :class="{ 'seal--open': open, 'seal--locked': locked }"
  >
    <header class="seal__head">
      <div>
        <p class="seal__kicker">
          {{ t("壬境判笺") }}
          <span
            class="seal__badge"
            :class="{ 'seal__badge--nine': judgement.system === 'nine' }"
          >
            {{ judgement.system === "nine" ? `${t("九神九宫")} · ${judgement.trigram}${t("宫")}` : t("传统六神") }}
          </span>
        </p>
        <p class="seal__headline">
          {{ headline.name }}
        </p>
        <p class="seal__meta">
          <span class="seal__meta-part">{{ headline.meta }}</span>
          <span
            v-if="judgement.stageNames[2] !== headline.name"
            class="seal__meta-part"
          >{{ t("三宫") }} {{ judgement.stageNames.join(" → ") }}</span>
          <span class="seal__meta-part">
            {{ judgement.system === "nine" ? `${judgement.trigram}${t("宫")} · ${t("方位")}${judgement.direction}` : `${t("方位")}${judgement.direction}` }}
          </span>
          <span class="seal__meta-part">{{ t("象色") }}{{ judgement.color }}</span>
        </p>
        <p class="seal__disclaimer">
          {{ t("传统文化娱乐参考，不构成医疗、投资、法律等决策依据") }}
        </p>
      </div>
      <span
        class="seal__stamp"
        aria-hidden="true"
      >{{ open ? t("已启") : t("待启") }}</span>
    </header>

    <p
      v-if="!open"
      class="seal__teaser"
    >
      {{ locked ? t("掌诀推演中，落定出封后可展笺。") : t("批语已封缄，展笺可见三才脉络与日加时合批。") }}
    </p>

    <button
      class="button seal__toggle"
      type="button"
      :aria-expanded="open"
      :aria-controls="bodyId"
      :disabled="locked"
      @click="open = !open"
    >
      {{ locked ? t("推演中") : open ? t("收笺归封") : t("展笺见批") }}
    </button>

    <div
      :id="bodyId"
      class="seal__body"
    >
      <div class="seal__body-inner">
        <p class="seal__label">
          {{ t("三才脉络") }}
        </p>
        <ol class="seal__lineage">
          <li
            v-for="(stage, index) in judgement.stages"
            :key="stage.label"
            class="seal__stage"
          >
            <span class="seal__stage-chip">{{ stage.label }} · {{ stage.name }}</span>
            <span class="seal__stage-text">{{ stage.text }}</span>
            <span
              v-if="index < judgement.stages.length - 1"
              class="seal__arrow"
              aria-hidden="true"
            />
          </li>
        </ol>

        <p class="seal__label">
          {{ t("日加时合批") }}
        </p>
        <p class="seal__relation">
          {{ judgement.relation }}
        </p>
        <p class="seal__verdict">
          {{ judgement.verdict }}
        </p>
        <p class="seal__summary">
          {{ t("主落宫总断") }}：{{ judgement.summary }}
        </p>

        <p class="seal__label">
          {{ t("五维短参（归宿宫）") }}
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

        <details class="seal__extras">
          <summary class="seal__extras-summary">
            {{ t("趣味附参 · 寻物与气象意象") }}
          </summary>
          <dl class="seal__extras-list">
            <div class="seal__extra">
              <dt>{{ t("寻物") }}</dt>
              <dd>{{ judgement.extras.lostItem }}</dd>
            </div>
            <div class="seal__extra">
              <dt>{{ t("气象") }}</dt>
              <dd>{{ judgement.extras.weather }}</dd>
            </div>
          </dl>
          <p class="seal__extras-note">
            {{ t("传统意象趣味对照，出行请以实际气象预报为准") }}
          </p>
        </details>

        <footer class="seal__foot">
          <p>{{ lunarText(record.lunar) }} · {{ record.dayBoundary }} {{ t("换日") }} · {{ t("三数") }} {{ record.inputs.join(" · ") }}</p>
          <p>
            {{ t("规则版本") }} {{ record.ruleId }}<template v-if="record.imported">
              · {{ t("来自导入") }}
            </template>
            · {{ t("传统文化娱乐参考，不构成医疗、投资、法律等决策依据") }}
          </p>
          <p v-if="cameraNote">
            {{ cameraNote }}
          </p>
        </footer>
      </div>
    </div>
  </section>
</template>
