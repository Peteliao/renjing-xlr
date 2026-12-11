<script setup lang="ts">
defineProps<{ skipped: boolean }>();

const emit = defineEmits<{ skip: []; cancel: [] }>();
</script>

<template>
  <section class="panel panel--stage">
    <h2 class="panel__title">
      采集中
    </h2>
    <p class="panel__line">
      正在合并当下样本…（最长 1.5 秒）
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
        跳过动画
      </button>
      <button
        class="button"
        type="button"
        @click="emit('cancel')"
      >
        取消本次起课
      </button>
    </div>
  </section>
</template>
