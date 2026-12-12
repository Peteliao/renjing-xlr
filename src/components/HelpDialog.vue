<script setup lang="ts">
import { ref } from "vue";
import { t } from "../ui/locale";

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<{ label?: string; compact?: boolean }>(), {
  label: "起课说明",
  compact: false,
});
const dialog = ref<HTMLDialogElement | null>(null);
const trigger = ref<HTMLButtonElement | null>(null);

function openDialog(): void {
  if (!dialog.value || dialog.value.open) return;
  dialog.value.showModal();
}

function closeDialog(): void {
  dialog.value?.close();
}

function restoreFocus(): void {
  trigger.value?.focus();
}

function onDialogClick(event: MouseEvent): void {
  if (event.target === dialog.value) dialog.value?.close();
}
</script>

<template>
  <button
    ref="trigger"
    class="help-open"
    :class="[$attrs.class, { 'help-open--compact': props.compact }]"
    type="button"
    aria-haspopup="dialog"
    :aria-label="t('起课说明')"
    :title="t('起课说明')"
    @click="openDialog"
  >
    <span
      class="help-open__mark"
      aria-hidden="true"
    >?</span>
    <span
      v-if="!props.compact"
      class="help-open__label"
    >{{ t(props.label) }}</span>
  </button>

  <dialog
    ref="dialog"
    class="help"
    aria-labelledby="help-title"
    @click="onDialogClick"
    @close="restoreFocus"
  >
    <div class="help__sheet">
      <header class="help__head">
        <h2
          id="help-title"
          class="help__title"
        >
          {{ t("掌诀与起课说明") }}
        </h2>
        <button
          class="help__close"
          type="button"
          :aria-label="t('关闭起课说明')"
          @click="closeDialog"
        >
          {{ t("关闭") }}
        </button>
      </header>

      <section
        class="help__steps"
        aria-labelledby="help-steps-title"
      >
        <h3 id="help-steps-title">
          {{ t("怎么用") }}
        </h3>
        <ol>
          <li>{{ t("选起课方式：报数、时间或手动。") }}</li>
          <li>{{ t("可填写「所问之事」，默认不存入记录。") }}</li>
          <li>{{ t("按住掌心至起课，或点下方「即刻起课」。") }}</li>
          <li>{{ t("展开批封看三宫与五维，结果会自动存到本机，可在「历史」回看与导出。") }}</li>
        </ol>
      </section>

      <div class="help__cards">
        <article class="help__card">
          <h3>{{ t("为何报数起课") }}</h3>
          <p>
            {{ t("传统时间起课以时辰为限，同一时辰内所得固定。旧时掌诀本有「变通取数」之说，任取三数皆可成课。本系统保留可复现的时间起课，同时以 CSPRNG 结合触摸、指针与时序采样，让起课的一刻真正参与进来。同一时刻、不同心境，也可以得到不同的一课。") }}
          </p>
        </article>

        <article class="help__card">
          <h3>{{ t("左手六宫") }}</h3>
          <p>
            {{ t("左手掌心向内，从食指根部起顺时针：大安（食指根）→ 留连（食指尖）→ 速喜（中指尖）→ 赤口（无名指尖）→ 小吉（无名指根）→ 空亡（中指根）。三数依次接力，每一段的起点计入第一位。") }}
          </p>
        </article>

        <article class="help__card">
          <h3>{{ t("三宫之意") }}</h3>
          <p>
            {{ t("三数落定，依次对应初境、过程与归宿。参看过程与归宿的五行为生克，再合日宫与时宫的配对，便成这一课的批语。所载皆为传统文化意象，仅供娱乐与自省；不作吉凶保证，也不涉医疗、投资与法律判断。") }}
          </p>
        </article>
      </div>

      <details class="help__faq">
        <summary class="help__faq-summary">
          {{ t("六神与九神九宫有何不同") }}
        </summary>
        <p>
          {{ t("传统六神只用左手六节外圈：大安（食指根）→ 留连（食指尖）→ 速喜（中指尖）→ 赤口（无名指尖）→ 小吉（无名指根）→ 空亡（中指根），顺时针循环。") }}
        </p>
        <p>
          {{ t("九神九宫铺满三指九节，推演仍按序号 1 大安 → 2 留连 → 3 速喜 → 4 赤口 → 5 小吉 → 6 空亡 → 7 病符 → 8 桃花 → 9 天德 循环；掌位按后天八卦排成上中下三行：食指尖留连、中留连下桃花对应中列速喜/空亡/小吉，无名指列病符/赤口/天德。两体系最大的口径差异是六神的留连属水，九神按巽宫属木；九神另有坤土病符、艮土桃花与乾金天德。") }}
        </p>
        <p>
          {{ t("体系切换只影响新起的一课；已保存的每课按自身规则版本复算与展示，可在历史中原样回看。") }}
        </p>
      </details>

      <details class="help__faq">
        <summary class="help__faq-summary">
          {{ t("换日口径怎么选") }}
        </summary>
        <p>
          {{ t("换日口径只决定晚上 23:00 到 24:00 这一段算哪一天：00:00 口径过了午夜才换日，23:00 口径一到晚上 11 点进入子时就换到次日。") }}
        </p>
        <p>
          {{ t("例：12 月 11 日 23:30 起课，00:00 口径仍算 11 日，23:00 口径算 12 日；两种口径的时辰都是子时。切换只影响新起课与时间起课对照，不改变已保存记录。") }}
        </p>
      </details>

      <details class="help__faq">
        <summary class="help__faq-summary">
          {{ t("设备传感器噪声采样是什么") }}
        </summary>
        <p>
          {{ t("设置里默认关闭的实验开关。开启后，报数起课会在本机摄像头连拍数帧，只取同一像素相邻帧差值的最低位作为环境样本，采完立即关闭镜头；画面不展示、不保存、不上传，全程不发起网络请求。") }}
        </p>
        <p>
          {{ t("它只是环境采样的一路，不等于硬件真随机：遮光程度、ISP 降噪与自动增益都会影响真实噪声质量。自检不通过（镜头过暗、过曝或帧间差异不足）时本次仍由基础随机数完成。") }}
        </p>
        <p>
          {{ t("开启时会先请求一次摄像头授权并立刻释放；iOS 主屏幕 PWA 重新打开后可能需要再次确认。") }}
        </p>
      </details>

      <details class="help__faq">
        <summary class="help__faq-summary">
          {{ t("规则包未核验是什么意思") }}
        </summary>
        <p>
          {{ t("当前规则文案仍在校订：起课、落宫与保存都可正常使用，但不作为正式发布或决策依据。页脚黄字提示即来自这里。") }}
        </p>
      </details>

      <p class="help__note">
        {{ t("传统文化体验参考，起课结果不构成任何决策依据。") }}
      </p>
    </div>
  </dialog>
</template>
