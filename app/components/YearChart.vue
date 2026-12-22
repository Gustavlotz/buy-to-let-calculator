<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { formatRand, formatShortRand } from '../format'

const props = defineProps<{
  title: string
  note: string
  kind: 'bars' | 'line'
  points: { year: number; value: number }[]
}>()

const HEIGHT = 220
const MARGIN = { top: 18, right: 16, bottom: 26, left: 58 }

const titleId = useId()
const frame = ref<HTMLElement>()
const width = ref(480)
const active = ref<number | null>(null)
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry && entry.contentRect.width > 0) width.value = entry.contentRect.width
  })
  observer.observe(frame.value!)
})
onBeforeUnmount(() => observer?.disconnect())

const ticks = computed(() => {
  const values = props.points.map((point) => point.value)
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const rough = (high - low || 1) / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!
  const first = Math.floor(low / step)
  const count = Math.max(1, Math.ceil(high / step) - first)
  return Array.from({ length: count + 1 }, (_, index) => (first + index) * step)
})

const plotWidth = computed(() => width.value - MARGIN.left - MARGIN.right)
const band = computed(() => plotWidth.value / props.points.length)
const x = (index: number) => MARGIN.left + band.value * (index + 0.5)
const y = (value: number) => {
  const low = ticks.value[0]!
  const high = ticks.value.at(-1)!
  return MARGIN.top + ((high - value) / (high - low)) * (HEIGHT - MARGIN.top - MARGIN.bottom)
}
const labelEvery = computed(() => Math.ceil(26 / band.value))

/** A bar from the zero line, rounded only at its far end. */
function bar(index: number, value: number): string {
  const barWidth = Math.min(28, Math.max(2, band.value - 4))
  const left = x(index) - barWidth / 2
  const zero = y(0)
  const end = y(value)
  const radius = Math.min(4, barWidth / 2, Math.abs(end - zero))
  const inner = end + (value < 0 ? -radius : radius)
  return `M${left},${zero}V${inner}Q${left},${end} ${left + radius},${end}H${left + barWidth - radius}Q${left + barWidth},${end} ${left + barWidth},${inner}V${zero}Z`
}
const line = computed(() =>
  props.points.map((point, i) => `${i ? 'L' : 'M'}${x(i)},${y(point.value)}`).join(''),
)
const activePoint = computed(() => (active.value === null ? undefined : props.points[active.value]))
const last = computed(() => props.points.length - 1)

function onPointer(event: PointerEvent): void {
  const offset = event.clientX - frame.value!.getBoundingClientRect().left - MARGIN.left
  active.value = Math.min(last.value, Math.max(0, Math.floor(offset / band.value)))
}
</script>

<template>
  <figure class="chart">
    <figcaption :id="titleId">
      <strong>{{ title }}</strong> <span class="muted">{{ note }}</span>
    </figcaption>
    <div
      ref="frame"
      class="frame"
      @pointermove="onPointer"
      @pointerdown="onPointer"
      @pointerleave="active = null"
    >
      <svg :width="width" :height="HEIGHT" role="img" :aria-labelledby="titleId">
        <g v-for="tick in ticks" :key="tick">
          <line
            :x1="MARGIN.left"
            :x2="width - MARGIN.right"
            :y1="y(tick)"
            :y2="y(tick)"
            :class="tick === 0 ? 'zero' : 'grid'"
          />
          <text :x="MARGIN.left - 8" :y="y(tick) + 4" text-anchor="end">
            {{ formatShortRand(tick) }}
          </text>
        </g>
        <template v-for="(point, index) in points" :key="point.year">
          <text v-if="index % labelEvery === 0" :x="x(index)" :y="HEIGHT - 6" text-anchor="middle">
            {{ point.year }}
          </text>
          <path
            v-if="kind === 'bars'"
            :d="bar(index, point.value)"
            class="bar"
            :class="{ faded: active !== null && active !== index }"
          />
        </template>
        <template v-if="kind === 'line'">
          <line
            v-if="active !== null"
            :x1="x(active)"
            :x2="x(active)"
            :y1="MARGIN.top"
            :y2="HEIGHT - MARGIN.bottom"
            class="crosshair"
          />
          <path :d="line" class="line" />
          <circle
            :cx="x(active ?? last)"
            :cy="y(points[active ?? last]!.value)"
            r="4.5"
            class="dot"
          />
        </template>
      </svg>
      <div
        v-if="activePoint"
        class="tooltip"
        :style="{
          left: `${Math.min(width - 64, Math.max(64, x(active!)))}px`,
          top: `${Math.max(46, y(Math.max(0, activePoint.value)) - 8)}px`,
        }"
      >
        <strong>{{ formatRand(activePoint.value) }}</strong> Year {{ activePoint.year }}
      </div>
    </div>
  </figure>
</template>

<style scoped>
.chart {
  margin: 0;
  min-width: 0;
}
.frame {
  position: relative;
  margin-top: 8px;
  overflow: hidden;
  touch-action: pan-y;
}
svg {
  display: block;
}
text {
  fill: var(--muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.grid {
  stroke: var(--line);
}
.zero {
  stroke: #94a3b8;
}
.crosshair {
  stroke: var(--field-border);
}
.bar {
  fill: var(--chart);
}
.faded {
  opacity: 0.45;
}
.line {
  fill: none;
  stroke: var(--chart);
  stroke-width: 2;
  stroke-linejoin: round;
}
.dot {
  fill: var(--chart);
  stroke: var(--card);
  stroke-width: 2;
}
.tooltip {
  position: absolute;
  transform: translate(-50%, -100%);
  padding: 4px 10px;
  border-radius: 8px;
  background: var(--ink);
  color: #fff;
  font-size: 12px;
  text-align: center;
  white-space: nowrap;
  pointer-events: none;
}
.tooltip strong {
  display: block;
  font-size: 14px;
}
</style>
