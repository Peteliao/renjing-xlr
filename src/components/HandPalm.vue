<script setup lang="ts">
import { computed } from "vue";
import { NINE_PALACES, PALACES, palaceName } from "../core/divination/palaces";
import type { PalmMark } from "../ui/handPath";
import { t } from "../ui/locale";

const props = withDefaults(
  defineProps<{
    lit?: readonly number[];
    now?: number | null;
    marks?: readonly PalmMark[];
    final?: number | null;
    charge?: boolean;
    /** 六宫外圈或九宫九宫格 */
    palaceCount?: 6 | 9;
  }>(),
  { lit: () => [], now: null, marks: () => [], final: null, charge: false, palaceCount: 6 },
);

/** 六神：掌心向内，顺时针一圈，与 PALACES 下标同序。 */
const SIX_NODES = [
  { x: 205, y: 420 },
  { x: 205, y: 228 },
  { x: 292, y: 188 },
  { x: 379, y: 228 },
  { x: 379, y: 420 },
  { x: 292, y: 412 },
] as const;

/**
 * 九神：按示例图的后天八卦洛书排布，下标仍是推演序号（大安=0…天德=8），
 * 视觉位置为食指（列 1）/中指（列 2）/无名指（列 3）指上、指中、指根。
 */
const NINE_NODES = [
  { x: 212, y: 318 }, // 0 大安 · 食指中节（震 · 东）
  { x: 212, y: 218 }, // 1 留连 · 食指上节（巽 · 东南）
  { x: 296, y: 188 }, // 2 速喜 · 中指上节（离 · 南）
  { x: 382, y: 318 }, // 3 赤口 · 无名指中节（兑 · 西）
  { x: 296, y: 412 }, // 4 小吉 · 中指下节（坎 · 北）
  { x: 296, y: 302 }, // 5 空亡 · 中指中节（中宫）
  { x: 382, y: 218 }, // 6 病符 · 无名指上节（坤 · 西南）
  { x: 212, y: 420 }, // 7 桃花 · 食指下节（艮 · 东北）
  { x: 382, y: 420 }, // 8 天德 · 无名指下节（乾 · 西北）
] as const;

/** 六神原有轮廓与掌纹：节点坐标按这套手形对齐。 */
const SIX_SKIN =
  "M 195,856 L 195,775 C 195,725 140,665 112,590 C 92,535 65,480 48,440 C 38,415 52,395 72,400 C 95,405 118,445 142,495 C 152,515 162,530 170,535 C 172,445 174,310 176,225 C 177,190 233,190 234,225 C 236,305 238,410 241,458 C 245,462 251,462 255,458 C 258,395 260,265 262,182 C 263,145 321,145 322,182 C 324,265 326,395 329,458 C 333,462 339,462 343,458 C 346,405 348,305 350,225 C 351,190 407,190 408,225 C 410,310 412,425 415,478 C 419,482 425,482 429,478 C 433,435 436,355 439,305 C 441,272 493,272 494,305 C 496,385 495,495 485,575 C 475,655 435,715 418,775 L 418,856 Z";

/** 九神参考图轮廓：三指九节按后天八卦排布。 */
const NINE_SKIN =
  "M 195,860 L 195,770 C 195,718 155,662 128,588 C 106,535 72,482 52,442 C 40,418 55,398 76,404 C 100,410 124,450 148,500 C 158,520 168,534 178,540 C 180,445 182,295 184,202 C 185,165 239,165 240,202 C 242,292 244,408 247,466 C 251,470 257,470 261,466 C 264,392 266,248 268,158 C 269,120 325,120 326,158 C 328,248 330,392 333,466 C 337,470 343,470 347,466 C 350,398 352,292 354,202 C 355,165 409,165 410,202 C 412,295 414,420 417,478 C 421,482 427,482 431,478 C 435,432 438,358 441,310 C 443,276 493,276 494,310 C 496,390 495,498 484,578 C 473,658 432,716 415,770 L 415,860 Z";

const SIX_CREASES = [
  "M 172,535 C 225,565 265,645 262,745",
  "M 182,532 C 265,540 345,575 415,625",
  "M 465,545 C 395,525 325,505 265,488",
  "M 110,488 C 122,482 132,475 138,468",
  "M 145,548 C 165,555 180,572 192,592",
];

const NINE_CREASES = [
  "M 172,535 C 225,565 265,645 262,745",
  "M 182,532 C 265,540 345,575 418,638",
  "M 465,545 C 395,525 325,505 265,488",
  "M 110,488 C 122,482 132,475 138,468",
  "M 145,548 C 165,555 180,572 192,592",
];

const JOINTS = [
  "M 190,275 Q 205,272 220,275",
  "M 192,282 Q 205,280 218,282",
  "M 188,358 Q 205,354 222,358",
  "M 190,366 Q 205,363 220,366",
  "M 188,468 Q 205,465 222,468",
  "M 276,245 Q 292,242 308,245",
  "M 278,252 Q 292,250 306,252",
  "M 274,348 Q 292,344 310,348",
  "M 276,356 Q 292,353 308,356",
  "M 274,468 Q 292,465 310,468",
  "M 364,275 Q 379,272 394,275",
  "M 366,282 Q 379,280 392,282",
  "M 362,358 Q 379,354 396,358",
  "M 364,366 Q 379,363 394,366",
  "M 362,468 Q 379,465 396,468",
  "M 450,352 Q 466,349 482,352",
  "M 452,359 Q 466,357 480,359",
  "M 448,415 Q 466,412 484,415",
  "M 450,422 Q 466,420 482,422",
];

const ORDER = ["初", "中", "终"];
// 六神多轮同落一宫时轮换徽标方位，避免「三」被覆盖；九神用固定右上角。
const SIX_MARK_OFFSETS = [
  [22, -22],
  [-24, -22],
  [22, 24],
] as const;

const nodes = computed(() => (props.palaceCount === 9 ? NINE_NODES : SIX_NODES));
const skinPath = computed(() => (props.palaceCount === 9 ? NINE_SKIN : SIX_SKIN));
const creases = computed(() => (props.palaceCount === 9 ? NINE_CREASES : SIX_CREASES));
const names = computed(() => (props.palaceCount === 9 ? NINE_PALACES : PALACES));
const label = computed(() =>
  t(`左手掌${props.palaceCount === 9 ? "九宫" : "六宫"}：${names.value.join("、")}`),
);

const litSet = computed(() => new Set(props.lit));
const trail = computed(() => {
  if (props.marks.length <= 1) return "";
  return props.marks
    .flatMap((mark) => {
      const node = nodes.value[mark.palace];
      return node ? [`${node.x},${node.y}`] : [];
    })
    .join(" ");
});

const markSlots = computed(() =>
  props.marks.flatMap((mark, index) => {
    const node = nodes.value[mark.palace];
    if (!node) return [];
    const seen = props.marks.slice(0, index).filter((other) => other.palace === mark.palace).length;
    const [dx, dy] =
      props.palaceCount === 9 ? [26, -26] : SIX_MARK_OFFSETS[seen % SIX_MARK_OFFSETS.length];
    return [
      {
        key: `${mark.order}-${mark.palace}`,
        x: node.x + dx,
        y: node.y + dy,
        text: t(ORDER[mark.order - 1] ?? String(mark.order)),
      },
    ];
  }),
);
</script>

<template>
  <svg
    class="palm__svg"
    viewBox="20 130 500 740"
    role="img"
    :aria-label="label"
  >
    <path
      class="palm__skin"
      :d="skinPath"
    />
    <g class="palm__crease">
      <path
        v-for="(d, index) in creases"
        :key="`crease-${index}`"
        :d="d"
      />
    </g>
    <g class="palm__joint">
      <path
        v-for="(d, index) in JOINTS"
        :key="`joint-${index}`"
        :d="d"
      />
    </g>

    <polyline
      v-if="trail"
      class="palm__trail"
      :points="trail"
    />

    <g
      v-if="charge"
      class="palm__charge"
      aria-hidden="true"
    >
      <circle
        class="palm__wave"
        cx="300"
        cy="590"
        r="72"
      />
      <circle
        class="palm__ring"
        cx="300"
        cy="590"
        r="58"
      />
    </g>

    <g
      v-for="(node, palace) in nodes"
      :key="palace"
      class="palm__node"
      :class="{
        'palm__node--lit': litSet.has(palace),
        'palm__node--now': now === palace,
        'palm__node--final': final === palace,
      }"
      :transform="`translate(${node.x}, ${node.y})`"
    >
      <circle
        v-if="final === palace"
        class="palm__halo"
        r="36"
      />
      <circle
        class="palm__node-ring"
        :r="palaceCount === 9 ? 25 : 28"
      />
      <text
        class="palm__node-text"
        :y="palaceCount === 9 ? 6.5 : 7.5"
      >{{ t(palaceName(palace, palaceCount)) }}</text>
      <text
        v-if="palaceCount === 9"
        class="palm__node-order"
        y="-17"
      >{{ palace + 1 }}</text>
    </g>

    <g
      v-for="slot in markSlots"
      :key="slot.key"
      class="palm__mark"
      :transform="`translate(${slot.x}, ${slot.y})`"
    >
      <circle r="11" />
      <text y="4.5">{{ slot.text }}</text>
    </g>
  </svg>
</template>
