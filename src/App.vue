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
import { probeCamera, type CameraProbe } from "./core/entropy/CameraShotProvider";
import {
  DEFAULT_RULE_PACK,
  findRulePack,
  palaceCountOf,
  RULE_JIUSHEN_V1,
} from "./core/divination/rules";
import type { DayBoundary, DivinationRecord } from "./types/domain";
import { cameraNoiseEnabled, setCameraNoiseEnabled } from "./ui/cameraNoise";
import { sealJudgement } from "./ui/present";
import {
  locale,
  localePreference,
  setLocalePreference,
  t,
  type LocalePreference,
} from "./ui/locale";
import {
  cycleTheme,
  setThemePreference,
  themePreference,
  type ThemePreference,
} from "./ui/theme";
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
  previewImport,
  confirmImport,
} = useDivination();

const brandMark = `${import.meta.env.BASE_URL}brand-mark.svg`;
const SYSTEM_STORAGE_KEY = "renjing.system";

function initialSystem(): "six" | "nine" {
  try {
    return localStorage.getItem(SYSTEM_STORAGE_KEY) === "nine" ? "nine" : "six";
  } catch {
    return "six";
  }
}

function setSystem(value: "six" | "nine"): void {
  system.value = value;
  try {
    localStorage.setItem(SYSTEM_STORAGE_KEY, value);
  } catch {
    // 隐私模式下忽略持久化失败，本次会话仍可切盘
  }
}

const tab = ref<"divine" | "history" | "settings">("divine");
const system = ref<"six" | "nine">(initialSystem());
const cameraProbing = ref(false);
const cameraNotice = ref("");

const CAMERA_PROBE_NOTICES: Record<Exclude<CameraProbe, { ok: true }>["reason"], string> = {
  insecure: "当前环境不是安全上下文（需 HTTPS 或 localhost），摄像头不可用，已保持关闭。",
  unsupported: "本机未检测到可用摄像头，已保持关闭。",
  denied: "未获得摄像头授权，已保持关闭；可在浏览器设置中允许后重试。",
  unavailable: "摄像头暂时无法启用，已保持关闭。",
};

/**
 * 预授权必须在这次点击的同步上下文里发起：若拖到起课时才弹系统授权窗，
 * 1500ms 采集窗口必然超时。失败一律回弹关闭并温和提示，不吓唬默认用户。
 */
async function onCameraToggle(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  if (!input.checked) {
    setCameraNoiseEnabled(false);
    cameraNotice.value = "";
    return;
  }
  cameraProbing.value = true;
  cameraNotice.value = "";
  try {
    const probe = await probeCamera();
    if (probe.ok) {
      setCameraNoiseEnabled(true);
      cameraNotice.value = "已开启：起课时用指腹轻覆镜头、留一点微光，采完即止。";
      return;
    }
    input.checked = false;
    setCameraNoiseEnabled(false);
    cameraNotice.value = CAMERA_PROBE_NOTICES[probe.reason];
  } finally {
    cameraProbing.value = false;
  }
}
const selectedRules = computed(() => (system.value === "nine" ? RULE_JIUSHEN_V1 : DEFAULT_RULE_PACK));

const themeText = computed(() => {
  const labels: Record<ThemePreference, [string, string]> = {
    auto: ["自动", "自"],
    light: ["浅色", "浅"],
    dark: ["深色", "深"],
  };
  const [long, short] = labels[themePreference.value];
  return { long: t(long), short: t(short), title: t(`切换主题（当前：${long}）`) };
});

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
const stageCount = computed<6 | 9>(() => {
  const pack = record.value ? findRulePack(record.value.ruleId) : undefined;
  return pack ? palaceCountOf(pack) : 6;
});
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
    selectedRules.value,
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
          {{ t("壬境") }}
        </h1>
        <p class="app__sub">
          {{ t("· 小六壬环境起课") }}
        </p>
      </div>
    </header>

    <div class="topbar">
      <nav
        class="tabs"
        :aria-label="t('视图切换')"
      >
        <button
          class="tabs__btn"
          :class="{ 'tabs__btn--on': tab === 'divine' }"
          type="button"
          :aria-pressed="tab === 'divine'"
          @click="tab = 'divine'"
        >
          {{ t("起课") }}
        </button>
        <button
          class="tabs__btn"
          :class="{ 'tabs__btn--on': tab === 'history' }"
          type="button"
          :aria-pressed="tab === 'history'"
          @click="tab = 'history'"
        >
          {{ t("历史") }}{{ history.length ? ` ${history.length}` : "" }}
        </button>
        <button
          class="tabs__btn"
          :class="{ 'tabs__btn--on': tab === 'settings' }"
          type="button"
          :aria-pressed="tab === 'settings'"
          @click="tab = 'settings'"
        >
          {{ t("设置") }}
        </button>
      </nav>
      <div class="topbar__actions">
        <fieldset
          class="locale-switch"
          :aria-label="t('界面语言')"
        >
          <legend class="visually-hidden">
            {{ t("界面语言") }}
          </legend>
          <button
            class="locale-switch__btn"
            :class="{ 'locale-switch__btn--on': locale !== 'zh-TW' }"
            type="button"
            :aria-pressed="locale !== 'zh-TW'"
            :title="t('简体中文')"
            @click="setLocalePreference('zh-CN')"
          >
            {{ t("简") }}
          </button>
          <button
            class="locale-switch__btn"
            :class="{ 'locale-switch__btn--on': locale === 'zh-TW' }"
            type="button"
            :aria-pressed="locale === 'zh-TW'"
            :title="t('繁體中文')"
            @click="setLocalePreference('zh-TW')"
          >
            {{ t("繁") }}
          </button>
        </fieldset>
        <button
          class="theme-toggle"
          type="button"
          :aria-label="themeText.title"
          :title="themeText.title"
          @click="cycleTheme"
        >
          <span class="theme-toggle__long">{{ themeText.long }}</span>
          <span class="theme-toggle__short">{{ themeText.short }}</span>
        </button>
        <HelpDialog
          class="tabs__help"
          :label="t('说明')"
        />
      </div>
    </div>

    <p
      class="live"
      role="status"
      aria-live="polite"
    >
      {{ t(message) }}
    </p>
    <p
      v-if="error"
      class="alert"
      role="alert"
    >
      {{ t(error) }}
    </p>

    <template v-if="tab === 'divine'">
      <CalmPanel
        v-if="phase === 'idle'"
        :lunar="lunar"
        :day-boundary="dayBoundary"
        :mode="mode"
        :question="question"
        :manual-numbers="manualNumbers"
        :busy="running"
        :interaction="interaction"
        :system="system"
        @update:mode="mode = $event"
        @update:question="question = $event"
        @update:manual-numbers="manualNumbers = $event"
        @update:system="setSystem"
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
          :palace-count="stageCount"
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

    <template v-else-if="tab === 'settings'">
      <section class="panel settings">
        <h2 class="panel__title">
          {{ t("设置") }}
        </h2>
        <p class="settings__lead">
          {{ t("仅影响本次设备及后续起课，不改变已保存的历史记录。") }}
        </p>
        <label class="check">
          <input
            type="checkbox"
            :checked="saveQuestion"
            @change="saveQuestion = ($event.target as HTMLInputElement).checked"
          >
          <span>{{ t("把问题文本存入本机记录（默认不存）") }}</span>
        </label>
        <label class="field">
          <span class="field__label">{{ t("界面语言") }}</span>
          <select
            class="field__input"
            :value="localePreference"
            @change="setLocalePreference(($event.target as HTMLSelectElement).value as LocalePreference)"
          >
            <option value="auto">
              {{ t("自动识别（跟随浏览器）") }}
            </option>
            <option value="zh-CN">
              简体中文
            </option>
            <option value="zh-TW">
              繁體中文
            </option>
          </select>
        </label>
        <label class="field">
          <span class="field__label">{{ t("界面主题") }}</span>
          <select
            class="field__input"
            :value="themePreference"
            @change="setThemePreference(($event.target as HTMLSelectElement).value as ThemePreference)"
          >
            <option value="auto">
              {{ t("自动（跟随系统）") }}
            </option>
            <option value="light">
              {{ t("浅色") }}
            </option>
            <option value="dark">
              {{ t("深色") }}
            </option>
          </select>
        </label>
        <label class="field">
          <span class="field__label">{{ t("换日口径") }}</span>
          <select
            class="field__input"
            :value="dayBoundary"
            @change="dayBoundary = ($event.target as HTMLSelectElement).value as DayBoundary"
          >
            <option value="00:00">
              {{ t("00:00（午夜换日）") }}
            </option>
            <option value="23:00">
              {{ t("23:00（子初换日）") }}
            </option>
          </select>
        </label>
        <div class="settings__boundary">
          <p class="panel__hint calm__setting-hint">
            {{ t("换日口径只决定晚上 23:00 到 24:00 这一段算哪一天：") }}
          </p>
          <ul class="settings__boundary-list">
            <li>
              {{ t("00:00 午夜换日：过了午夜 12 点才算次日；23:00–23:59 仍算当天，适合按日历日期习惯。") }}
            </li>
            <li>
              {{ t("23:00 子初换日：一到晚上 11 点进入子时就换到次日，传统时辰排法常用。") }}
            </li>
          </ul>
          <p class="panel__hint calm__setting-hint">
            {{ t("例：12 月 11 日 23:30 起课，00:00 口径仍算 11 日；23:00 口径算 12 日。两种口径的时辰都是子时。该设置只影响新起课与时间起课对照，不改变已保存记录。") }}
          </p>
        </div>
        <div class="settings__camera">
          <label class="check">
            <input
              type="checkbox"
              :checked="cameraNoiseEnabled"
              :disabled="cameraProbing"
              @change="onCameraToggle"
            >
            <span>{{ t("设备传感器噪声采样（实验）") }}</span>
          </label>
          <p class="panel__hint calm__setting-hint">
            {{ t("默认关闭。开启后起课会在本机摄像头抓取数帧，只计算同一像素相邻帧的差值并立即销毁图像，绝不保存或上传画面；起课时请虚掩镜头并留一点微光，压成全黑会被自检拒收；iOS 主屏幕 PWA 下可能需再次确认授权。") }}
          </p>
          <p
            v-if="cameraNotice"
            class="panel__hint"
            role="status"
          >
            {{ t(cameraNotice) }}
          </p>
        </div>
      </section>
    </template>

    <template v-else>
      <HistoryPanel
        :records="history"
        :error="historyError"
        :export-records="exportRecords"
        :preview-import="previewImport"
        :confirm-import="confirmImport"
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
        {{ t("传统文化娱乐参考，不构成医疗、投资、法律等决策依据") }}
      </p>
      <p
        v-if="!DEFAULT_RULE_PACK.verified"
        class="app__warn"
      >
        {{ t("规则包未核验 · 详见「起课说明」") }}
      </p>
    </footer>
  </main>
</template>
