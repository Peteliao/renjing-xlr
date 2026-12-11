<script setup lang="ts">
import { computed, ref } from "vue";
import type { DivinationRecord } from "../types/domain";
import type { PalmMark } from "../ui/handPath";
import { findRulePack, palaceCountOf } from "../core/divination/rules";
import {
  entropyLines,
  entropySummary,
  modeLabel,
  palaceViews,
  rulePackKnown,
  sealJudgement,
  shareText,
  shareTitle,
  timeFacts,
} from "../ui/present";
import { t } from "../ui/locale";
import HandPalm from "./HandPalm.vue";
import SealCard from "./SealCard.vue";

const props = defineProps<{
  record: DivinationRecord;
  saved?: boolean;
  saveError?: string;
  /** 跳过动画、减少动效或历史回看时批封直接展开 */
  startOpen?: boolean;
}>();

const emit = defineEmits<{ restart: [] }>();
const shareNotice = ref("");
const sharing = ref(false);

const views = computed(() => palaceViews(props.record));
const known = computed(() => rulePackKnown(props.record));
const judgement = computed(() => sealJudgement(props.record));
const palaceCount = computed<6 | 9>(() => {
  const pack = findRulePack(props.record.ruleId);
  return pack ? palaceCountOf(pack) : 9;
});
const facts = computed(() => timeFacts(props.record));
const lines = computed(() => (props.record.entropy ? entropyLines(props.record.entropy) : []));
const summary = computed(() => (props.record.entropy ? entropySummary(props.record.entropy) : ""));
const marks = computed<PalmMark[]>(() =>
  props.record.palaces.map((palace, position) => ({ palace, order: position + 1 })),
);

async function copyShareText(): Promise<void> {
  sharing.value = true;
  try {
    await navigator.clipboard.writeText(shareText(props.record).text);
    shareNotice.value = t("判笺文本已复制（不含所问之事）");
  } catch {
    shareNotice.value = t("复制失败，请检查浏览器剪贴板权限");
  } finally {
    sharing.value = false;
  }
}

function wrapLine(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    if (char === "\n") {
      lines.push(line);
      line = "";
      continue;
    }
    if (context.measureText(line + char).width > maxWidth && line) {
      lines.push(line);
      line = char;
    } else {
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function downloadShareImage(): void {
  shareNotice.value = "";
  if (typeof document === "undefined") return;
  const { text } = shareText(props.record);
  const canvas = document.createElement("canvas");
  const scale = 2;
  const width = 720;
  const height = 1040;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d");
  if (!context) {
    shareNotice.value = t("当前浏览器无法绘制分享图");
    return;
  }
  context.scale(scale, scale);
  context.fillStyle = "#f7f4ee";
  context.fillRect(0, 0, width, height);
  context.strokeStyle = "#d7dfd9";
  context.lineWidth = 2;
  context.strokeRect(28, 28, width - 56, height - 56);
  context.fillStyle = "#253d34";
  context.font = "600 34px serif";
  context.fillText(shareTitle(props.record), 56, 96);
  context.font = "22px sans-serif";
  context.fillStyle = "#40594f";

  const lines = wrapLine(context, text, width - 112).flatMap((line) =>
    line === "" ? [""] : wrapLine(context, line, width - 112),
  );
  let y = 156;
  for (const line of lines.slice(1)) {
    if (y > height - 60) break;
    context.fillText(line, 56, y);
    y += 38;
  }
  context.fillStyle = "#7a8a82";
  context.font = "18px sans-serif";
  context.fillText("已脱敏 · 不含所问之事", 56, height - 54);

  const link = document.createElement("a");
  link.download = `renjing-seal-${props.record.id}.png`;
  link.href = canvas.toDataURL("image/png");
  document.body.append(link);
  link.click();
  link.remove();
  shareNotice.value = t("判笺 PNG 已生成（不含所问之事）");
}

async function nativeShare(): Promise<void> {
  if (typeof navigator.share !== "function") {
    shareNotice.value = t("当前浏览器不支持系统分享，可复制文本或下载 PNG");
    return;
  }
  try {
    await navigator.share({ title: "壬境 · 小六壬判笺", text: shareText(props.record).text });
    shareNotice.value = t("已调起系统分享");
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return;
    shareNotice.value = t("系统分享未完成，可复制文本或下载 PNG");
  }
}
</script>

<template>
  <section class="panel result">
    <header class="result__head">
      <h2 class="panel__title">
        {{ t("结果") }}
      </h2>
      <p class="result__meta">
        {{ modeLabel(record) }} · {{ t("入宫三数") }} {{ record.inputs.join(" · ") }}
      </p>
    </header>

    <p
      v-if="judgement"
      class="result__guide"
    >
      {{ t("从初到终看事情脉络，批语以归宿宫为主；五维与趣味附参在批封内。") }}
    </p>

    <p
      v-if="!known"
      class="panel__hint"
    >
      {{ t("未知规则包") }} {{ record.ruleId }}，{{ t("仅显示落宫名与入宫三数") }}
    </p>

    <div
      class="result__grid"
      :class="{ 'result__grid--single': !judgement }"
    >
      <div class="result__hand">
        <ol class="palaces">
          <li
            v-for="(palace, position) in views"
            :key="position"
            class="palace palace--chip"
          >
            <span class="palace__tag">{{ t(["初", "中", "终"][position]) }}</span>
            <p class="palace__name">
              {{ palace.name }}
            </p>
            <p
              v-if="palace.auspice"
              class="palace__meta"
            >
              {{ palace.element }} · {{ palace.auspice }}
            </p>
          </li>
        </ol>

        <div class="palm palm--stage">
          <HandPalm
            :lit="record.palaces"
            :marks="marks"
            :final="record.palaces[2]"
            :palace-count="palaceCount"
          />
        </div>

        <div class="stage__actions">
          <button
            class="button button--primary"
            type="button"
            @click="emit('restart')"
          >
            {{ t("再起一课") }}
          </button>
          <div class="result__share">
            <p class="result__share-label">
              {{ t("分享 / 保存判笺") }}
            </p>
            <div class="result__share-actions">
              <button
                class="button button--small"
                type="button"
                :disabled="sharing"
                @click="copyShareText"
              >
                {{ t("复制判笺文本") }}
              </button>
              <button
                class="button button--small"
                type="button"
                @click="downloadShareImage"
              >
                {{ t("保存判笺 PNG") }}
              </button>
              <button
                class="button button--small"
                type="button"
                @click="nativeShare"
              >
                {{ t("系统分享") }}
              </button>
            </div>
            <p
              v-if="shareNotice"
              class="panel__hint"
              role="status"
            >
              {{ t(shareNotice) }}
            </p>
            <p class="result__share-note">
              {{ t("默认不含「所问之事」，全程不发起网络请求") }}
            </p>
          </div>
        </div>
      </div>

      <div
        v-if="judgement"
        class="result__seal"
      >
        <SealCard
          :record="record"
          :judgement="judgement"
          :start-open="startOpen"
        />
      </div>
    </div>

    <p
      v-if="saved === false && saveError"
      class="panel__hint"
    >
      {{ t("未能写入本机记录：") }}{{ t(saveError) }}
    </p>

    <details class="audit">
      <summary class="audit__summary">
        {{ t("课课明细") }}
      </summary>

      <dl class="facts">
        <div
          v-for="fact in facts"
          :key="fact.label"
          class="facts__row"
        >
          <dt>{{ fact.label }}</dt>
          <dd>
            {{ fact.text }}
            <span
              v-if="fact.note"
              class="facts__note"
            >{{ fact.note }}</span>
          </dd>
        </div>
        <div class="facts__row">
          <dt>{{ t("规则包") }}</dt>
          <dd>{{ record.ruleId }}</dd>
        </div>
        <div
          v-if="record.imported"
          class="facts__row"
        >
          <dt>{{ t("来源") }}</dt>
          <dd>{{ t("来自导入") }}</dd>
        </div>
        <div
          v-if="record.question"
          class="facts__row"
        >
          <dt>{{ t("所问之事") }}</dt>
          <dd>{{ record.question }}</dd>
        </div>
      </dl>

      <div
        v-if="record.entropy"
        class="entropy"
      >
        <h3 class="entropy__title">
          {{ t("采样状态") }}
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

      <div class="audit__palaces">
        <h3 class="entropy__title">
          {{ t("三宫单断") }}
        </h3>
        <ul class="audit__palace-list">
          <template
            v-for="(palace, position) in views"
            :key="position"
          >
            <li
              v-if="palace.summary"
              class="audit__palace"
            >
              <strong>{{ t(["初", "中", "终"][position]) }} · {{ palace.name }}</strong>
              {{ palace.summary }}
            </li>
          </template>
        </ul>
      </div>
    </details>

    <p class="result__disclaimer">
      {{ t("传统文化娱乐参考，不构成医疗、投资、法律等决策依据") }}
    </p>
  </section>
</template>
