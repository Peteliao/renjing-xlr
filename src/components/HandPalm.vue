<script setup lang="ts">
import { computed } from "vue";
import { PALACES } from "../core/divination/palaces";
import type { PalmMark } from "../ui/handPath";

const props = withDefaults(
  defineProps<{
    lit?: readonly number[];
    now?: number | null;
    marks?: readonly PalmMark[];
    final?: number | null;
    charge?: boolean;
  }>(),
  { lit: () => [], now: null, marks: () => [], final: null, charge: false },
);

/** 左手掌心朝前、大拇指在左；顺时针绕一圈，与 PALACES 下标同序。 */
const NODES = [
  { x: 205, y: 420 },
  { x: 205, y: 228 },
  { x: 292, y: 188 },
  { x: 379, y: 228 },
  { x: 379, y: 420 },
  { x: 292, y: 412 },
] as const;

const CREASES = [
  "M 172,535 C 225,565 265,645 262,745",
  "M 182,532 C 265,540 345,575 415,625",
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
// 多轮同落一宫时逐枚展示，按落宫顺序轮换徽标方位，避免「三」被覆盖。
const MARK_OFFSETS = [
  [22, -22],
  [-24, -22],
  [22, 24],
] as const;

const litSet = computed(() => new Set(props.lit));
const markSlots = computed(() =>
  props.marks.map((mark, index) => {
    const node = NODES[mark.palace];
    const seen = props.marks.slice(0, index).filter((other) => other.palace === mark.palace).length;
    const [dx, dy] = MARK_OFFSETS[seen % MARK_OFFSETS.length];
    return {
      key: `${mark.palace}-${mark.order}`,
      x: node.x + dx,
      y: node.y + dy,
      text: ORDER[mark.order - 1] ?? String(mark.order),
    };
  }),
);
const trail = computed(() => {
  const points = props.marks.map((mark) => NODES[mark.palace]);
  return points.length >= 2 ? points.map((node) => `${node.x},${node.y}`).join(" ") : "";
});

const label = `左手掌六宫：${PALACES.join("、")}`;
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
      d="M 195,856 L 195,775 C 195,725 140,665 112,590 C 92,535 65,480 48,440 C 38,415 52,395 72,400 C 95,405 118,445 142,495 C 152,515 162,530 170,535 C 172,445 174,310 176,225 C 177,190 233,190 234,225 C 236,305 238,410 241,458 C 245,462 251,462 255,458 C 258,395 260,265 262,182 C 263,145 321,145 322,182 C 324,265 326,395 329,458 C 333,462 339,462 343,458 C 346,405 348,305 350,225 C 351,190 407,190 408,225 C 410,310 412,425 415,478 C 419,482 425,482 429,478 C 433,435 436,355 439,305 C 441,272 493,272 494,305 C 496,385 495,495 485,575 C 475,655 435,715 418,775 L 418,856 Z"
    />
    <g class="palm__crease">
      <path
        v-for="(d, index) in CREASES"
        :key="index"
        :d="d"
      />
    </g>
    <g class="palm__joint">
      <path
        v-for="(d, index) in JOINTS"
        :key="index"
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
      v-for="(node, palace) in NODES"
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
        r="28"
      />
      <text
        class="palm__node-text"
        y="7.5"
      >{{ PALACES[palace] }}</text>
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
