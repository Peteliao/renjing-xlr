<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  POSTER_HEIGHT,
  POSTER_SCALE,
  POSTER_WIDTH,
  drawPromoPoster,
} from "../ui/promoCanvas";
import {
  PROMO_LANG_LABELS,
  PROMO_SET_IDS,
  PROMO_SET_LABELS,
  PROMO_THEME_MODE_LABELS,
  PROMO_UI,
  defaultPromoUrl,
  renderPromoShare,
  type PromoLang,
  type PromoThemeMode,
} from "../ui/promoCopy";
import { locale } from "../ui/locale";

type ThemeMode = "auto" | PromoThemeMode;

const systemDark = ref(false);
const setIndex = ref(0);
const themeMode = ref<ThemeMode>("auto");
const lang = ref<PromoLang>(locale.value === "zh-TW" ? "zh-TW" : "zh-CN");
const url = ref(defaultPromoUrl());
const notice = ref("");
const canvasRef = ref<HTMLCanvasElement | null>(null);

let mediaQuery: MediaQueryList | undefined;

const set = computed(() => PROMO_SET_IDS[setIndex.value]);
const ui = computed(() => PROMO_UI[lang.value]);
const effectiveTheme = computed<PromoThemeMode>(() =>
  themeMode.value === "auto" ? (systemDark.value ? "dark" : "light") : themeMode.value,
);
const effectiveUrl = computed(() => url.value.trim() || defaultPromoUrl());
const shareText = computed(() => renderPromoShare(lang.value, set.value, effectiveUrl.value));
const posterLabel = computed(
  () => `${ui.value.preview}：${PROMO_SET_LABELS[lang.value][set.value]} · ${PROMO_THEME_MODE_LABELS[lang.value][themeMode.value]}`,
);

function onMotionChange(event: MediaQueryListEvent): void {
  systemDark.value = event.matches;
}

async function renderPoster(): Promise<void> {
  await nextTick();
  const canvas = canvasRef.value;
  if (!canvas) return;
  const context = canvas.getContext("2d");
  if (!context) {
    notice.value = ui.value.canvasFailed;
    return;
  }
  canvas.width = POSTER_WIDTH * POSTER_SCALE;
  canvas.height = POSTER_HEIGHT * POSTER_SCALE;
  context.setTransform(POSTER_SCALE, 0, 0, POSTER_SCALE, 0, 0);
  drawPromoPoster(context, {
    set: set.value,
    theme: effectiveTheme.value,
    lang: lang.value,
    url: effectiveUrl.value,
  });
}

function resetUrl(): void {
  url.value = defaultPromoUrl();
}

async function copyShare(): Promise<void> {
  try {
    await navigator.clipboard.writeText(shareText.value);
    notice.value = ui.value.copied;
  } catch {
    notice.value = ui.value.copyFailed;
  }
}

function downloadPoster(): void {
  const canvas = canvasRef.value;
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (!blob) {
      notice.value = ui.value.canvasFailed;
      return;
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `renjing-promo-${set.value}-${lang.value}-${effectiveTheme.value}.png`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    notice.value = ui.value.downloaded;
  }, "image/png");
}

async function systemShare(): Promise<void> {
  notice.value = ui.value.shareNotice;
  try {
    await navigator.share({
      title: "壬境 RenJing",
      text: shareText.value,
      url: effectiveUrl.value,
    });
    notice.value = "";
  } catch {
    notice.value = ui.value.shareFailed;
  }
}

watch([setIndex, themeMode, lang, url], () => void renderPoster());

onMounted(() => {
  if (typeof window !== "undefined" && window.matchMedia) {
    mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    systemDark.value = mediaQuery.matches;
    mediaQuery.addEventListener("change", onMotionChange);
  }
  void renderPoster();
});

onBeforeUnmount(() => {
  mediaQuery?.removeEventListener("change", onMotionChange);
});
</script>

<template>
  <section class="panel promo-workbench">
    <header class="promo-workbench__head">
      <h3 class="panel__title">
        {{ ui.title }}
      </h3>
      <p class="settings__lead">
        {{ ui.lead }}
      </p>
    </header>

    <div class="promo-controls">
      <label class="field">
        <span class="field__label">{{ ui.setLabel }}</span>
        <select
          v-model.number="setIndex"
          class="field__input"
        >
          <option
            v-for="(id, index) in PROMO_SET_IDS"
            :key="id"
            :value="index"
          >
            {{ PROMO_SET_LABELS[lang][id] }}
          </option>
        </select>
      </label>
      <label class="field">
        <span class="field__label">{{ ui.themeModeLabel }}</span>
        <select
          v-model="themeMode"
          class="field__input"
        >
          <option
            v-for="mode in ['auto', 'light', 'dark'] as const"
            :key="mode"
            :value="mode"
          >
            {{ PROMO_THEME_MODE_LABELS[lang][mode] }}
          </option>
        </select>
      </label>
      <label class="field">
        <span class="field__label">{{ ui.langLabel }}</span>
        <select
          v-model="lang"
          class="field__input"
        >
          <option
            v-for="code in ['zh-CN', 'zh-TW'] as const"
            :key="code"
            :value="code"
          >
            {{ PROMO_LANG_LABELS[code] }}
          </option>
        </select>
      </label>
      <label class="field promo-controls__url">
        <span class="field__label">{{ ui.urlLabel }}</span>
        <input
          v-model="url"
          class="field__input"
          type="url"
          inputmode="url"
          spellcheck="false"
          :aria-label="ui.urlLabel"
        >
      </label>
      <button
        class="button button--small promo-controls__reset"
        type="button"
        @click="resetUrl"
      >
        {{ ui.resetUrl }}
      </button>
      <p class="panel__hint promo-controls__hint">
        {{ ui.urlHint }}
      </p>
    </div>

    <div class="promo-preview">
      <canvas
        ref="canvasRef"
        class="promo-canvas"
        role="img"
        :aria-label="posterLabel"
      />
    </div>

    <div class="promo-share">
      <p class="seal__label">
        {{ lang === "zh-CN" ? "配套推广文案" : "配套推廣文案" }}
      </p>
      <textarea
        class="promo-share__text"
        readonly
        rows="6"
        :value="shareText"
      />
      <div class="promo-actions">
        <button
          class="button button--primary"
          type="button"
          @click="copyShare"
        >
          {{ ui.copy }}
        </button>
        <button
          class="button"
          type="button"
          @click="downloadPoster"
        >
          {{ ui.download }}
        </button>
        <button
          class="button"
          type="button"
          @click="systemShare"
        >
          {{ ui.share }}
        </button>
      </div>
      <p
        v-if="notice"
        class="panel__hint"
        role="status"
      >
        {{ notice }}
      </p>
      <p class="panel__hint promo-share__note">
        {{ ui.disclaimer }}
      </p>
    </div>
  </section>
</template>
