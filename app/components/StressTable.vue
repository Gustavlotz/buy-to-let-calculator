<script setup lang="ts">
import { computed } from 'vue'
import { withGrowthOf, type Analysis, type ScenarioName } from '../calc/analyse'
import type { Projection } from '../calc/projection'
import { BASE_SCENARIO, type Assumptions, type Scenario } from '../calc/types'
import { formatInput, formatRand, formatReturn, isNegative } from '../format'
import { doc } from '../model/store'

defineProps<{ analysis: Analysis }>()

const names: { key: ScenarioName; label: string }[] = [
  { key: 'bad', label: 'Bad' },
  { key: 'base', label: 'Normal' },
  { key: 'best', label: 'Good' },
]
const scenarios = computed<Record<ScenarioName, Scenario>>(() => ({
  base: BASE_SCENARIO,
  ...doc.value.rules.stress,
}))
const assumptionRows: { label: string; text: (s: Scenario, a: Assumptions) => string }[] = [
  {
    label: 'Bond rate',
    text: (s, a) => `${formatInput(Math.max(0, a.bondRatePct + s.rateChangePct))}%`,
  },
  { label: 'Empty months in year 1', text: (s) => String(s.emptyMonths) },
  { label: 'Special levy', text: (s) => formatRand(s.specialLevy) },
  { label: 'Rent growth per year', text: (_, a) => `${formatInput(a.rentGrowthPct)}%` },
  { label: 'Cost growth per year', text: (_, a) => `${formatInput(a.costGrowthPct)}%` },
  { label: 'Value growth per year', text: (_, a) => `${formatInput(a.valueGrowthPct)}%` },
]
interface Row {
  label: string
  value: (p: Projection) => number | null
  isReturn?: boolean
}
const resultRows: Row[] = [
  { label: 'Cash flow per month, year 1', value: (p) => p.years[0]!.cashBeforeTax / 12 },
  { label: 'After tax, per month, year 1', value: (p) => p.years[0]!.cashAfterTax / 12 },
  { label: 'Total cash invested', value: (p) => p.totalInvested },
  { label: 'Equity after the bond term', value: (p) => p.years.at(-1)!.equity },
  { label: 'Property return (IRR)', value: (p) => p.propertyIrr, isReturn: true },
]
const show = (row: Row, p: Projection) => {
  const value = row.value(p)
  return row.isReturn ? formatReturn(value) : formatRand(value ?? 0)
}
</script>

<template>
  <div class="table-scroll" tabindex="0" role="region" aria-label="Stress test">
    <table>
      <thead>
        <tr>
          <th scope="col"><span class="sr-only">Figure</span></th>
          <th v-for="name in names" :key="name.key" scope="col">{{ name.label }}</th>
        </tr>
      </thead>
      <tbody class="muted">
        <tr v-for="row in assumptionRows" :key="row.label">
          <th scope="row">{{ row.label }}</th>
          <td v-for="name in names" :key="name.key">
            {{ row.text(scenarios[name.key], withGrowthOf(analysis.assumptions, name.key)) }}
          </td>
        </tr>
      </tbody>
      <tbody>
        <tr v-for="row in resultRows" :key="row.label">
          <th scope="row">{{ row.label }}</th>
          <td
            v-for="name in names"
            :key="name.key"
            :class="{ negative: isNegative(show(row, analysis.scenarios[name.key])) }"
          >
            {{ show(row, analysis.scenarios[name.key]) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
