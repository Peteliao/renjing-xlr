<script setup lang="ts">
import { ref } from "vue";
import type { ImportSummary } from "../storage/HistoryStore";
import { MAX_IMPORT_BYTES } from "../storage/recordSchema";
import type { DivinationRecord } from "../types/domain";
import { importErrorText, modeLabel, palaceViews, wallClock } from "../ui/present";

const props = defineProps<{
  records: DivinationRecord[];
  error?: string;
  exportRecords: () => Promise<string>;
  importRecords: (text: string) => Promise<ImportSummary>;
}>();

const emit = defineEmits<{ select: [record: DivinationRecord]; remove: [id: string] }>();

const confirmId = ref<string | undefined>();
const summary = ref<ImportSummary | undefined>();
const importError = ref<string | undefined>();
const busy = ref(false);

function itemTitle(record: DivinationRecord): string {
  return palaceViews(record)
    .map((palace) => palace.name)
    .join(" → ");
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
  try {
    if (file.size > MAX_IMPORT_BYTES) {
      throw new Error(`导入文件超过 ${MAX_IMPORT_BYTES} 字节上限`);
    }
    summary.value = await props.importRecords(await file.text());
  } catch (err) {
    importError.value = importErrorText(err);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="panel">
    <h2 class="panel__title">
      历史记录
    </h2>
    <p
      v-if="error"
      class="panel__hint"
    >
      {{ error }}
    </p>
    <p
      v-if="records.length === 0"
      class="history__empty"
    >
      暂无记录。每次起课会自动保存到本机，也可导入此前导出的 JSON。
    </p>

    <ul
      v-else
      class="history"
    >
      <li
        v-for="record in records"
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
        </button>
        <div class="history__actions">
          <button
            v-if="confirmId !== record.id"
            class="button button--small"
            type="button"
            @click="askRemove(record.id)"
          >
            删除
          </button>
          <template v-else>
            <button
              class="button button--small button--danger"
              type="button"
              @click="confirmRemove(record.id)"
            >
              确认删除
            </button>
            <button
              class="button button--small"
              type="button"
              @click="askRemove(record.id)"
            >
              取消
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
        导出 JSON
      </button>
      <label class="button">
        <span>导入 JSON</span>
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
      记录仅存本机浏览器，清理站点数据会丢失；可导出 JSON 备份或迁移。
    </p>

    <p
      v-if="importError"
      class="panel__hint"
      role="alert"
    >
      {{ importError }}
    </p>

    <div
      v-if="summary"
      class="import-summary"
      role="status"
    >
      <p class="import-summary__line">
        导入完成：成功 {{ summary.imported }} 条 / 跳过重复 {{ summary.duplicates }} 条 / 拒绝
        {{ summary.rejected.length }} 条
      </p>
      <ul
        v-if="summary.rejected.length > 0"
        class="import-summary__list"
      >
        <li
          v-for="item in summary.rejected"
          :key="item.index"
        >
          第 {{ item.index + 1 }} 条<template v-if="item.id">
            （{{ item.id }}）
          </template>：{{ item.reason }}
        </li>
      </ul>
    </div>
  </section>
</template>
