<script setup lang="ts">
import { ref } from "vue";
import type { ImportPlan, ImportProgress, ImportSummary } from "../storage/HistoryStore";
import type { DivinationRecord } from "../types/domain";
import {
  filterRecords,
  importErrorText,
  modeLabel,
  type ModeFilter,
  type PalaceFilter,
  palaceViews,
  wallClock,
} from "../ui/present";
import { MAX_IMPORT_BYTES } from "../storage/recordSchema";
import { t } from "../ui/locale";

const props = defineProps<{
  records: DivinationRecord[];
  error?: string;
  exportRecords: () => Promise<string>;
  previewImport: (text: string, onProgress?: (progress: ImportProgress) => void) => Promise<ImportPlan>;
  confirmImport: (plan: ImportPlan) => Promise<ImportSummary>;
}>();

const emit = defineEmits<{ select: [record: DivinationRecord]; remove: [id: string] }>();

const modeOptions: { value: ModeFilter; label: string }[] = [
  { value: "all", label: "全部" },
  { value: "entropy", label: "报数" },
  { value: "time", label: "时间" },
  { value: "manual", label: "手动" },
];
const palaceOptions: { value: PalaceFilter; label: string }[] = [
  { value: "all", label: "全部" },
  { value: 0, label: "大安" },
  { value: 1, label: "留连" },
  { value: 2, label: "速喜" },
  { value: 3, label: "赤口" },
  { value: 4, label: "小吉" },
  { value: 5, label: "空亡" },
  { value: 6, label: "病符" },
  { value: 7, label: "桃花" },
  { value: 8, label: "天德" },
];

const confirmId = ref<string | undefined>();
const progress = ref<ImportProgress | undefined>();
const summary = ref<ImportSummary | undefined>();
const importError = ref<string | undefined>();
const busy = ref(false);
const query = ref("");
const modeFilter = ref<ModeFilter>("all");
const palaceFilter = ref<PalaceFilter>("all");
const pending = ref<{ text: string; plan: ImportPlan } | undefined>();

function itemTitle(record: DivinationRecord): string {
  return palaceViews(record)
    .map((palace) => palace.name)
    .join(" → ");
}

function filtered(records: readonly DivinationRecord[]): DivinationRecord[] {
  return filterRecords(records, query.value, modeFilter.value, palaceFilter.value);
}

function askRemove(id: string): void {
  confirmId.value = confirmId.value === id ? undefined : id;
}

function confirmRemove(id: string): void {
  confirmId.value = undefined;
  emit("remove", id);
}

async function onExport(): Promise<void> {
  busy.value = true;
  importError.value = undefined;
  try {
    const json = await props.exportRecords();
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `xiaoliuren-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    importError.value = importErrorText(err);
  } finally {
    busy.value = false;
  }
}

async function onFile(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;

  busy.value = true;
  summary.value = undefined;
  importError.value = undefined;
  pending.value = undefined;
  progress.value = undefined;
  try {
    if (file.size > MAX_IMPORT_BYTES) {
      throw new Error(`导入文件超过 ${MAX_IMPORT_BYTES} 字节上限`);
    }
    const text = await file.text();
    const plan = await props.previewImport(text, (value) => {
      progress.value = value;
    });
    pending.value = { text, plan };
  } catch (err) {
    importError.value = importErrorText(err);
  } finally {
    busy.value = false;
    progress.value = undefined;
  }
}

async function confirmPending(): Promise<void> {
  if (!pending.value) return;
  busy.value = true;
  importError.value = undefined;
  try {
    summary.value = await props.confirmImport(pending.value.plan);
    pending.value = undefined;
  } catch (err) {
    importError.value = importErrorText(err);
  } finally {
    busy.value = false;
  }
}

function cancelPending(): void {
  pending.value = undefined;
}
</script>

<template>
  <section class="panel">
    <h2 class="panel__title">
      {{ t("历史记录") }}
    </h2>
    <p
      v-if="error"
      class="panel__hint"
    >
      {{ t(error) }}
    </p>

    <div class="history__filters">
      <label class="history__search">
        <span class="visually-hidden">{{ t("搜索所问之事或宫位名") }}</span>
        <input
          v-model="query"
          class="field__input"
          type="search"
          :placeholder="t('搜所问之事 / 宫位名')"
        >
      </label>
      <div
        class="history__pills"
        role="group"
        :aria-label="t('起课模式筛选')"
      >
        <button
          v-for="option in modeOptions"
          :key="option.value"
          class="history__pill"
          :class="{ 'history__pill--on': modeFilter === option.value }"
          type="button"
          :aria-pressed="modeFilter === option.value"
          @click="modeFilter = option.value"
        >
          {{ t(option.label) }}
        </button>
      </div>
      <div
        class="history__pills history__pills--palaces"
        role="group"
        :aria-label="t('最终落宫筛选')"
      >
        <button
          v-for="option in palaceOptions"
          :key="option.value"
          class="history__pill"
          :class="{ 'history__pill--on': palaceFilter === option.value }"
          type="button"
          :aria-pressed="palaceFilter === option.value"
          @click="palaceFilter = option.value"
        >
          {{ t(option.label) }}
        </button>
      </div>
    </div>

    <p
      v-if="busy && progress"
      class="panel__hint"
      role="status"
    >
      {{ t("正在校验第") }} {{ progress.processed }} / {{ progress.total }} {{ t("条…") }}
    </p>

    <p
      v-if="records.length === 0"
      class="history__empty"
    >
      {{ t("暂无记录。每次起课会自动保存到本机，也可导入此前导出的 JSON。") }}
    </p>
    <p
      v-else-if="filtered.length === 0"
      class="history__empty"
    >
      {{ t("没有符合条件的记录，试试清空搜索或筛选。") }}
    </p>

    <ul
      v-else
      class="history"
    >
      <li
        v-for="record in filtered(records)"
        :key="record.id"
        class="history__item"
      >
        <button
          class="history__main"
          type="button"
          @click="emit('select', record)"
        >
          <span class="history__time">{{ wallClock(record).text }}</span>
          <span class="history__palaces">{{ itemTitle(record) }}</span>
          <span class="history__mode">{{ modeLabel(record) }}</span>
          <span
            v-if="record.imported"
            class="history__badge"
          >{{ t("来自导入") }}</span>
        </button>
        <div class="history__actions">
          <button
            v-if="confirmId !== record.id"
            class="button button--small"
            type="button"
            @click="askRemove(record.id)"
          >
            {{ t("删除") }}
          </button>
          <template v-else>
            <button
              class="button button--small button--danger"
              type="button"
              @click="confirmRemove(record.id)"
            >
              {{ t("确认删除") }}
            </button>
            <button
              class="button button--small"
              type="button"
              @click="askRemove(record.id)"
            >
              {{ t("取消") }}
            </button>
          </template>
        </div>
      </li>
    </ul>

    <div class="history__io">
      <button
        class="button"
        type="button"
        :disabled="busy"
        @click="onExport"
      >
        {{ t("导出 JSON") }}
      </button>
      <label class="button">
        <span>{{ t("导入 JSON") }}</span>
        <input
          class="visually-hidden"
          type="file"
          accept="application/json,.json"
          :disabled="busy"
          @change="onFile"
        >
      </label>
    </div>

    <p class="history__note">
      {{ t("记录仅存本机浏览器，清理站点数据会丢失；可导出 JSON 备份或迁移。传统文化娱乐参考，不构成医疗、投资、法律等决策依据。") }}
    </p>

    <div
      v-if="pending"
      class="import-preview"
      role="dialog"
      aria-modal="true"
      :aria-label="t('导入前确认')"
    >
      <h3 class="panel__title">
        {{ t("导入前确认") }}
      </h3>
      <p class="import-preview__line">
        {{ t("即将新增") }} {{ pending.plan.summary.imported }} {{ t("条、重复跳过") }}
        {{ pending.plan.summary.duplicates }} {{ t("条、拒绝") }}
        {{ pending.plan.summary.rejected.length }} {{ t("条。") }}
      </p>
      <p
        v-if="pending.plan.summary.timezoneUnverified > 0"
        class="panel__hint"
      >
        {{ t("未核验时间依据") }} {{ pending.plan.summary.timezoneUnverified }} {{ t("条：原时区无法核验或农历交叉核验已跳过，导入后详情会标注。") }}
      </p>
      <ul
        v-if="pending.plan.summary.rejected.length > 0"
        class="import-summary__list"
      >
        <li
          v-for="item in pending.plan.summary.rejected"
          :key="item.index"
        >
          {{ t("第") }} {{ item.index + 1 }} {{ t("条") }}<template v-if="item.id">
            （{{ item.id }}）
          </template>：{{ t(item.reason) }}
          <template v-if="item.timezoneUnverified">
            ；{{ t("原时区在当前设备无法核验时间依据，已跳过农历交叉核验") }}
          </template>
        </li>
      </ul>
      <div class="import-preview__actions">
        <button
          class="button button--small"
          type="button"
          @click="onExport"
        >
          {{ t("导入前先导出当前记录备份") }}
        </button>
        <button
          class="button button--small button--primary"
          type="button"
          :disabled="busy"
          @click="confirmPending"
        >
          {{ t("确认导入") }}
        </button>
        <button
          class="button button--small"
          type="button"
          @click="cancelPending"
        >
          {{ t("取消") }}
        </button>
      </div>
    </div>

    <p
      v-if="importError"
      class="panel__hint"
      role="alert"
    >
      {{ t(importError) }}
    </p>

    <div
      v-if="summary"
      class="import-summary"
      role="status"
    >
      <p class="import-summary__line">
        {{ t("导入完成：成功") }} {{ summary.imported }} {{ t("条 / 跳过重复") }} {{ summary.duplicates }} {{ t("条 / 拒绝") }}
        {{ summary.rejected.length }} {{ t("条") }}<template v-if="summary.timezoneUnverified > 0">
          / {{ t("未核验时间依据") }} {{ summary.timezoneUnverified }} {{ t("条") }}
        </template>
      </p>
      <ul
        v-if="summary.rejected.length > 0"
        class="import-summary__list"
      >
        <li
          v-for="item in summary.rejected"
          :key="item.index"
        >
          {{ t("第") }} {{ item.index + 1 }} {{ t("条") }}<template v-if="item.id">
            （{{ item.id }}）
          </template>：{{ t(item.reason) }}
        </li>
      </ul>
    </div>
  </section>
</template>
