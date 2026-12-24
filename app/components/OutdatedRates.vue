<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue'
import { formatInput, formatRand } from '../format'
import type { Property } from '../model/document'
import { DEFAULT_ASSUMPTIONS, type OfficialDefault } from '../model/fields'
import { assumptionsFor, confirmSetting, doc, outdatedRates, setAssumption } from '../model/store'

/** With null, this is about the shared assumptions and can correct them. */
const { property } = defineProps<{ property: Property | null }>()

/** The last rate was dealt with, so this warning and its buttons are gone. */
const emit = defineEmits<{ cleared: [] }>()

const NAMES: Record<OfficialDefault, { saved: string; current: string }> = {
  bondRatePct: { saved: 'Bond rate', current: 'prime is now' },
  officialRatePct: { saved: 'SARS official interest rate', current: 'now' },
  donationsExemption: {
    saved: 'Donations tax exemption left',
    current: 'the full exemption is now',
  },
}
const format = (key: OfficialDefault, value: number) =>
  key === 'donationsExemption' ? formatRand(value) : `${formatInput(value)}%`

const rates = computed(() => {
  const values = property ? assumptionsFor(property) : doc.value.assumptions
  return outdatedRates(property ?? undefined).map((key) => ({
    key,
    ...NAMES[key],
    savedValue: format(key, values[key]),
    currentValue: format(key, DEFAULT_ASSUMPTIONS[key]),
  }))
})

const box = useTemplateRef<HTMLElement>('box')
/** The button that was pressed goes away, so the keyboard position moves to the next one. */
async function moveFocus(): Promise<void> {
  await nextTick()
  const next = box.value?.querySelector('button')
  if (next) next.focus()
  else emit('cleared')
}
function applyCurrent(key: OfficialDefault): Promise<void> {
  setAssumption(key, DEFAULT_ASSUMPTIONS[key])
  return moveFocus()
}
function keepSaved(key: OfficialDefault): Promise<void> {
  confirmSetting(key)
  return moveFocus()
}
</script>

<template>
  <div v-if="rates.length" ref="box" class="warning" role="note" aria-label="Outdated saved rates">
    <strong>{{
      property ? 'These results use outdated rates.' : 'Saved rates are outdated.'
    }}</strong>
    <template v-if="property">
      Correct them under Assumptions, or in this property's overrides.
    </template>
    <ul>
      <li v-for="rate in rates" :key="rate.key">
        {{ rate.saved }}: {{ rate.savedValue }} saved, {{ rate.current }} {{ rate.currentValue }}.
        <template v-if="!property">
          <button type="button" class="link" @click="applyCurrent(rate.key)">
            Use {{ rate.currentValue }}<span class="sr-only"> for {{ rate.saved }}</span>
          </button>
          <button
            v-if="rate.key !== 'officialRatePct'"
            type="button"
            class="link"
            @click="keepSaved(rate.key)"
          >
            Keep {{ rate.savedValue }}<span class="sr-only"> for {{ rate.saved }}</span>
          </button>
        </template>
      </li>
    </ul>
  </div>
</template>

<style scoped>
ul {
  margin: 0;
  padding-left: 1.25rem;
}
button + button {
  margin-left: 0.75rem;
}
</style>
