<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import AreaNote from './AreaNote.vue'
import { useAreaSearch } from './areaSearch'
import { errorText, formatRand, formatRate } from '../../format'
import type { Place } from '../../location/shared'
import {
  findMunicipalServices,
  OPINIONS,
  type MunicipalFigures,
  type MunicipalServices,
} from '../../location/municipal'

const props = defineProps<{ place: Place | null }>()
const notes = defineModel<string>('notes', { required: true })

const search = (
  place: Place,
  signal: AbortSignal,
): Promise<{ services?: MunicipalServices; problem?: string }> =>
  findMunicipalServices(place, signal).then(
    (services) => ({ services }),
    (error: unknown) => ({ problem: errorText(error) }),
  )
const { result, status, load } = useAreaSearch(
  () => props.place,
  "Looking for the municipality's figures…",
  search,
)

/** 2025 becomes "2024/25". */
const formatYear = (year: number) => `${year - 1}/${String(year).slice(-2)}`
const formatDay = (day: string) =>
  new Date(day).toLocaleDateString('en-ZA', { timeZone: 'UTC', dateStyle: 'long' })
const formatAmount = (amount: number) =>
  amount < 100_000 ? formatRand(amount) : `R${formatRate(amount / 1_000_000)} million`
const describeBadSpending = ({ badSpending = 0, badSpendingPct }: MunicipalFigures) => {
  if (badSpending === 0) return 'none reported'
  const amount = formatAmount(badSpending)
  if (badSpendingPct === undefined) return amount
  return `${amount}, equal to ${badSpendingPct || 'less than 1'}% of its spending`
}
</script>

<template>
  <AreaModule
    title="Municipal services"
    description="How well the municipality is run, and what you know about refuse, roads and electricity."
  >
    <output class="note" :class="{ error: result?.problem }" aria-label="Municipality search">{{
      result?.problem ?? status
    }}</output>
    <div v-if="result?.problem" class="actions">
      <button type="button" class="button" @click="load">Try again</button>
    </div>
    <template v-if="result?.services">
      <p v-if="!result.services.figures" class="finding">
        There are no municipal figures for this location.
      </p>
      <template v-else>
        <p class="finding">{{ result.services.figures.name }}</p>
        <ul>
          <li v-for="({ year, opinion }, index) in result.services.figures.audits" :key="year">
            {{ formatYear(year) }} audit: {{ OPINIONS[opinion].label }}.
            <template v-if="index === 0">{{ OPINIONS[opinion].meaning }}</template>
          </li>
        </ul>
        <p v-if="result.services.figures.electricityPct !== undefined">
          Electricity: billed customers {{ result.services.figures.electricityPct }}% of what it
          spent on buying power in {{ formatYear(result.services.year) }}. Typical is
          {{ result.services.typical.electricityPct }}%. Below 100%, it loses money before paying
          for upkeep.
        </p>
        <p v-if="result.services.figures.badSpending !== undefined">
          Unauthorised, irregular and wasteful spending in {{ formatYear(result.services.year) }}:
          {{ describeBadSpending(result.services.figures) }}. Typical is
          {{ result.services.typical.badSpendingPct }}%.
        </p>
        <p class="warning">
          These figures are about the municipality's money, not whether refuse is collected or roads
          are fixed in this street. Ask the neighbours. Source:
          <a href="https://municipaldata.treasury.gov.za" target="_blank" rel="noopener noreferrer"
            >Municipal Money, National Treasury<span class="sr-only"> in a new tab</span></a
          >, updated {{ formatDay(result.services.updatedOn) }}. The percentages and typical figures
          are this app's own calculations.
        </p>
      </template>
    </template>
    <AreaNote
      v-model="notes"
      label="What you know about services there"
      placeholder="Refuse collection, potholes, street lights, power cuts, how fast faults are fixed"
    />
  </AreaModule>
</template>

<style scoped>
.warning {
  margin-top: 6px;
}
</style>
