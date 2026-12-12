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

      <details
        class="help__fold"
        open
      >
        <summary class="help__fold-summary">
          <span class="help__fold-title">{{ t("怎么用") }}</span>
        </summary>
        <div class="help__fold-body">
          <ol>
            <li>{{ t("顶部选择推演体系（传统六神 或 九神九宫）及起课方式（报数起课、时间起课或手动报数）。") }}</li>
            <li>{{ t("如有需要可先在「所问之事」填写心念所问（默认不保存、不上传，需在设置中开启才留存本机）。") }}</li>
            <li>{{ t("长按掌心 0.6 秒聚气，或点击「即刻起课」；也可提前按空格 / 回车（桌面端）触发。") }}</li>
            <li>{{ t("掐指动画定格后点击「展笺见批」，查看三才脉络、日加时合批、五行生克与五维参考；记录自动存至本机 IndexedDB，可在「历史」中检索、回看与导出备份。") }}</li>
          </ol>
        </div>
      </details>

      <details class="help__fold">
        <summary class="help__fold-summary">
          <span class="help__fold-title">{{ t("为何提供「报数起课」与「可选传感器采样」") }}</span>
        </summary>
        <div class="help__fold-body">
          <p>
            <strong>{{ t("传统依据：") }}</strong>{{ t("按真实时辰起课虽有确定性，但同一时辰（两小时）内多人起课会得到完全相同的一课。传统掌诀本有「变通取数」之法——任取三数、写字或抽牌皆可入掌诀，只保留推演规则不变。") }}
          </p>
          <p>
            <strong>{{ t("系统实现：") }}</strong>{{ t("壬境在保留可复现「时间起课」的同时，提供「报数起课」。默认零权限、零外网模式下，系统以浏览器密码学安全随机数生成器（CSPRNG：crypto.getRandomValues()）为底座，结合当下触摸轨迹、按压微秒时长与运行抖动混合生成 1–36 三数（36 同时是 6 与 9 的公倍数，落宫严格等概率、无取模偏差）。") }}
          </p>
          <p>
            <strong>{{ t("可选传感器实验（默认关闭）：") }}</strong>{{ t("在「设置」中可主动开启「设备传感器噪声采样（实验）」。开启并授权后，仅在本地连拍数帧遮光/微光画面，计算同像素跨帧绿通道时间差分并立即销毁图像、关闭摄像头。若环境过暗、无差异或拒绝授权，系统如实记录原因并平滑退回基础随机数。界面仅报告采样状态与字节数，绝不虚构「硬件物理真随机」或「熵值评分」。") }}
          </p>
        </div>
      </details>

      <details class="help__fold">
        <summary class="help__fold-summary">
          <span class="help__fold-title">{{ t("小六壬的由来：历占源流与民间掌故") }}</span>
        </summary>
        <div class="help__fold-body">
          <p>
            <strong>{{ t("实考源流：") }}</strong>{{ t("按常见术数史与文献线索（具体演变脉络仍待学术版本学细考），小六壬虽与「大六壬、奇门遁甲、太乙神数」并称中的「六壬」同名，但实质上并非古代复杂式法，而是历注与民间掌诀简法的一脉——融合了古代六曜历注与宋代流传的六轮兀法（见《居家必用事类全集·六轮经兀法》）。南宋末至元初类书《事林广记》中，已明确载有「大安、留连、速喜、赤口、小吉、空亡」六曜名称与次序（另有异本作泰安、流连、则吉等，后世六曜历注亦于十四世纪传入日本并沿用至今）。明清时期，《增补许真君万全玉匣记》等民间通书广泛收录题为「李淳风六壬时课」的掌诀歌诀，使其在坊间大行其道。") }}
          </p>
          <p>
            <strong>{{ t("民间托名：") }}</strong>{{ t("民间亦常托名三国诸葛亮行军前在马鞍上掐指预测吉凶而称「马前课 / 诸葛马前课」（注意与预言诗集《马前课》同名而实非一物），或托名唐代天文学家李淳风所创。本系统将传奇掌故与文献源流区分阐述，方便使用者理性了解其文化脉络。") }}
          </p>
        </div>
      </details>

      <details class="help__fold">
        <summary class="help__fold-summary">
          <span class="help__fold-title">{{ t("九神九宫的由来与两体系核心差异") }}</span>
        </summary>
        <div class="help__fold-body">
          <p>
            <strong>{{ t("九神九宫渊源：") }}</strong>{{ t("在传统六神之外，民间及部分道传法脉后来吸收洛书九宫数理与后天八卦方位，在「大安～空亡」六神基础上增入病符、桃花、天德三神，将左手食指、中指、无名指的上、中、下全部九节一一对应，称为「九神小六壬」或「九宫六壬」。") }}
          </p>
          <p>
            <strong>{{ t("六神版（xiaoliu-v1.1）排法：") }}</strong>{{ t("只用中三指外圈六节，顺时针绕圈：大安（食指根）→ 留连（食指尖）→ 速喜（中指尖）→ 赤口（无名指尖）→ 小吉（无名指根）→ 空亡（中指根）。") }}
          </p>
          <p>
            <strong>{{ t("九神九宫版（jiushen-v1）排法：") }}</strong>{{ t("推演计数仍按序号 1 大安 → 2 留连 → 3 速喜 → 4 赤口 → 5 小吉 → 6 空亡 → 7 病符 → 8 桃花 → 9 天德 循环（每段起点计 1）；但在手掌上按后天八卦空间落位铺成三行：") }}
          </p>
          <ul>
            <li>{{ t("食指（左列）：上节 2 留连（巽·东南）、中节 1 大安（震·正东）、下节 8 桃花（艮·东北）；") }}</li>
            <li>{{ t("中指（中列）：上节 3 速喜（离·正南）、中节 6 空亡（中·中央）、下节 5 小吉（坎·正北）；") }}</li>
            <li>{{ t("无名指（右列）：上节 7 病符（坤·西南）、中节 4 赤口（兑·正西）、下节 9 天德（乾·西北）。") }}</li>
          </ul>
          <p>
            <strong>{{ t("最关键口径差异：") }}</strong>{{ t("六神版「留连」属水（北方、黑色）；九神版因「留连」居巽宫，五行转属木（东南、青色）；因此同样起出 大安 → 留连，六神为「水生木」，九神为「木木比和」。另需说明，民间对九神掌位与五行（如小吉、留连归属）尚有其他口传异说，本系统在 jiushen-v1 中明确选定「洛书八卦主流口径」并公开留档。体系切换只影响新起课，旧记录按当时保存的 ruleId 原样复算。") }}
          </p>
        </div>
      </details>

      <details class="help__fold">
        <summary class="help__fold-summary">
          <span class="help__fold-title">{{ t("三宫之意与批断边界") }}</span>
        </summary>
        <div class="help__fold-body">
          <p>
            {{ t("三数依次落定为初境（起势 / 月宫）、过程（经过 / 日宫）与归宿（结局 / 时宫）。系统先按过程与归宿的五行关系推演生克，再结合两宫「日加时」合批（六神 36 组 / 九神 81 组）、单宫总断、五维短参（谋事、财物、感情、出行、身心）及可折叠的寻物气象附参生成「壬境判笺」。") }}
          </p>
          <p>
            {{ t("所有批语均由本项目独立撰写，取传统意象作文化娱乐与自我反观之用，不作结果保证，也不构成医疗、投资、法律或重大生活决策依据。") }}
          </p>
        </div>
      </details>

      <details class="help__fold">
        <summary class="help__fold-summary">
          <span class="help__fold-title">{{ t("换日口径为何有两种：子初（23:00）与子正（00:00）的流派分歧") }}</span>
        </summary>
        <div class="help__fold-body">
          <p>
            <strong>{{ t("分歧根源：") }}</strong>{{ t("传统干支纪时以十二地支分一日为十二个两小时区间，其中子时（23:00–00:59）恰恰横跨午夜零点——前半段 23:00–23:59 称「夜子时 / 晚子时」，后半段 00:00–00:59 称「早子时 / 正子时」。历代术数典籍（如《渊海子平》《命理探源》《紫微斗数全书》等）对深夜 23:00 这一小时究竟归今天还是算明天，长期存在两派不同规定：") }}
          </p>
          <ul>
            <li>{{ t("00:00 换日（子正换日 / 夜子时制 · 本系统默认）：主张太阳过午夜子正（00:00）才真正进入新一日；23:00–23:59 虽入子时，但农历日数仍属当天——与现代民用公历和《万年历》日常习惯完全同步，不易混淆日期。") }}</li>
            <li>{{ t("23:00 换日（子初换日制）：主张「一阳初生于子初」，认为子时是完整不可分割的时段，只要晚上 11 点一入子时，农历日期就应同步提前进至次日。") }}</li>
          </ul>
          <p>
            <strong>{{ t("实际差异范围：") }}</strong>{{ t("两派的唯一差别仅发生在 23:00–23:59 这 60 分钟（例如 12 月 11 日 23:30，00:00 口径算 11 日子时，23:00 口径算 12 日子时；一过 00:00 则两派完全一致）。壬境提供双口径自由切换，并把选用口径永久写入每条记录快照，保证跨夜对比与历史复算绝对清晰。") }}
          </p>
        </div>
      </details>

      <details class="help__fold">
        <summary class="help__fold-summary">
          <span class="help__fold-title">{{ t("已正式核验的规则包与版本机制") }}</span>
        </summary>
        <div class="help__fold-body">
          <p>
            {{ t("当前正式环境默认搭载两套已通过构建门禁与项目作者核验（verified: true）的规则包：传统六神 xiaoliu-v1.1（同时只读保留 xiaoliu-v1 兼容历史备份）与九神九宫 jiushen-v1。") }}
          </p>
          <p>
            <strong>{{ t("「项目作者核验版」含义：") }}</strong>{{ t("代表算法推演、流派选型自洽性与全部原创批语均已完成审校锁定，但如实声明并非古籍版刻逐页学术校勘本。") }}
          </p>
          <p>
            <strong>{{ t("版本不可变承诺：") }}</strong>{{ t("已正式发布的规则包永不就地改写内容；未来若增补新流派或学术校订，将另建新版本 ruleId 并重新过闸门审核，确保旧记录永不漂移。（仅当你在非正式预览分支看到页脚未核验提示时，才代表该实验规则包仍在校订中。）") }}
          </p>
        </div>
      </details>

      <p class="help__note">
        {{ t("传统文化体验参考，起课结果不构成任何决策依据。") }}
      </p>
    </div>
  </dialog>
</template>
