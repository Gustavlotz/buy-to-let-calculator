<script setup lang="ts">
import { computed } from 'vue'
import { formatInput, formatRand } from '../format'
import type { WhatIfValues } from '../model/whatIf'

/** The saved figures the sliders start from. */
const props = defineProps<{ saved: Required<WhatIfValues> }>()
const changes = defineModel<WhatIfValues>({ required: true })
const emit = defineEmits<{ keep: [] }>()

type Key = keyof WhatIfValues
const percent = (value: number) => `${formatInput(value)}%`

/** Limits sit a whole number of steps from the saved value, so the slider can return to it. */
function range(value: number, step: number, down: number, up: number) {
  return {
    step,
    min: value - Math.floor(down / step + 1e-9) * step,
    max: value + Math.floor(up / step + 1e-9) * step,
  }
}
const sliders = computed(() => {
  const { rent, bondRatePct, occupancyPct } = props.saved
  return [
    {
      key: 'bondRatePct' as Key,
      label: 'Bond rate',
      format: percent,
      ...range(bondRatePct, 0.25, Math.min(5, bondRatePct), Math.min(5, 40 - bondRatePct)),
    },
    {
      key: 'rent' as Key,
      label: 'Rent per month',
      format: formatRand,
      ...range(rent, 100, rent / 2, Math.min(Math.max(rent / 2, 5_000), 10_000_000 - rent)),
    },
    {
      key: 'occupancyPct' as Key,
      label: 'Occupancy',
      format: percent,
      ...range(occupancyPct, 1, Math.min(50, occupancyPct), 100 - occupancyPct),
    },
  ].map((slider) => ({ ...slider, value: changes.value[slider.key] ?? props.saved[slider.key] }))
})
const isChanged = computed(() => Object.keys(changes.value).length > 0)

function slide(key: Key, event: Event): void {
  const value = Math.round(Number((event.target as HTMLInputElement).value) * 100) / 100
  const { [key]: _previous, ...others } = changes.value
  const isSaved = Math.abs(value - props.saved[key]) < 0.006
  changes.value = isSaved ? others : { ...others, [key]: value }
}
</script>

<template>
  <section class="card stack" :class="{ active: isChanged }">
    <div class="head">
      <h2>What if</h2>
      <div class="actions">
        <button type="button" class="button" :disabled="!isChanged" @click="changes = {}">
          Reset
        </button>
        <button type="button" class="button primary" :disabled="!isChanged" @click="emit('keep')">
          Keep these
        </button>
      </div>
    </div>
    <div class="fields">
      <div v-for="slider in sliders" :key="slider.key" class="slider">
        <label :for="`what-if-${slider.key}`">{{ slider.label }}</label>
        <output :for="`what-if-${slider.key}`" :aria-label="`${slider.label} now`">
          {{ slider.format(slider.value) }}
        </output>
        <input
          :id="`what-if-${slider.key}`"
          type="range"
          :min="slider.min"
          :max="slider.max"
          :step="slider.step"
          :value="slider.value"
          :aria-valuetext="slider.format(slider.value)"
          @input="slide(slider.key, $event)"
        />
        <span v-if="changes[slider.key] !== undefined" class="muted">
          Saved: {{ slider.format(saved[slider.key]) }}
        </span>
      </div>
    </div>
    <output class="muted" aria-label="What-if status">
      {{
        isChanged
          ? 'Everything below uses the sliders. Nothing is saved until you choose "Keep these".'
          : 'Move a slider to test a change without saving it.'
      }}
    </output>
  </section>
</template>

<style scoped>
.active {
  border-color: var(--gold-deep);
}
.slider {
  display: grid;
  grid-template-columns: 1fr auto;
  align-content: start;
  font-size: 14px;
}
.slider output {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
input,
.muted {
  grid-column: 1 / -1;
}
input {
  width: 100%;
  height: 32px;
  margin: 0;
  accent-color: var(--ink);
}
</style>
