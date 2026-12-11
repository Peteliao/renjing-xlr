<script setup lang="ts">
import { t } from "../ui/locale";

defineProps<{ skipped: boolean; persisting: boolean }>();

const emit = defineEmits<{ skip: []; cancel: [] }>();
</script>

<template>
  <section class="panel panel--stage">
    <h2 class="panel__title">
      {{ t("采集中") }}
    </h2>
    <p class="panel__line">
      {{ t("正在合并当下样本…（最长 1.5 秒）") }}
    </p>
    <div
      v-if="!skipped"
      class="pulse"
      aria-hidden="true"
    >
      <span class="pulse__dot" />
      <span class="pulse__dot" />
      <span class="pulse__dot" />
    </div>
    <div class="stage__actions">
      <button
        v-if="!skipped"
        class="button"
        type="button"
        @click="emit('skip')"
      >
        {{ t("跳过动画") }}
      </button>
      <!-- 采集完成提交前取消不入库；进入持久化写入后不再中止，按钮禁用。 -->
      <button
        class="button"
        type="button"
        :disabled="persisting"
        @click="emit('cancel')"
      >
        {{ persisting ? t("正在写入，不可取消") : t("取消本次起课") }}
      </button>
    </div>
  </section>
</template>
