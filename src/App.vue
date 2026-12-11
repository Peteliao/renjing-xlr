<script setup lang="ts">
import { lunarOf } from "./core/calendar/lunarOf";
import { shichenOf } from "./core/calendar/shichen";
import { RULE_XIAOLIU_V1 } from "./core/divination/rules";

const dayBoundary = "00:00";
const now = new Date();
const lunar = lunarOf(now, dayBoundary);
const shichen = shichenOf(now.getHours());
</script>

<template>
  <main class="shell">
    <h1 class="shell__title">
      小六壬
    </h1>
    <p class="shell__line">
      农历 {{ lunar.year }} 年{{ lunar.isLeap ? "闰" : "" }}{{ lunar.month }} 月 {{ lunar.day }} 日 ·
      {{ shichen }} 时辰
    </p>
    <p class="shell__line">
      换日口径：{{ dayBoundary }}
    </p>
    <p
      v-if="!RULE_XIAOLIU_V1.verified"
      class="shell__warn"
    >
      规则包未核验
    </p>
    <p class="shell__note">
      传统文化娱乐参考，不构成医疗、投资、法律等决策依据
    </p>
  </main>
</template>
