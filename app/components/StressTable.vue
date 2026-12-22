<script setup lang="ts">
import { computed } from 'vue'
import type { Analysis, ScenarioName } from '../calc/analyse'
import type { Projection } from '../calc/projection'
import { BASE_SCENARIO, type Scenario } from '../calc/types'
import { formatInput, formatRand, formatReturn, isNegative } from '../format'
import { doc } from '../model/store'

const props = defineProps<{ analysis: Analysis }>()

const names: { key: ScenarioName; label: string }[] = [
  { key: 'bad', label: 'Bad' },
  { key: 'base', label: 'Base' },
  { key: 'best', label: 'Best' },
]
const scenarios = computed<Record<ScenarioName, Scenario>>(() => ({
  base: BASE_SCENARIO,
  ...doc.value.rules.stress,
}))
const assumptionRows = computed(() => {
  const { bondRatePct, valueGrowthPct } = props.analysis.assumptions
  return [
    {
      label: 'Bond rate',
      text: (s: Scenario) => `${formatInput(Math.max(0, bondRatePct + s.rateChangePct))}%`,
    },
    { label: 'Empty months in year 1', text: (s: Scenario) => String(s.emptyMonths) },
    { label: 'Special levy', text: (s: Scenario) => formatRand(s.specialLevy) },
    {
      label: 'Value growth per year',
      text: (s: Scenario) => `${formatInput(s.valueGrowthPct ?? valueGrowthPct)}%`,
    },
  ]
})
interface Row {
  label: string
  value: (p: Projection) => number | null
  isReturn?: boolean
}
const resultRows: Row[] = [
  { label: 'Cash flow per month, year 1', value: (p) => p.years[0]!.cashBeforeTax / 12 },
  { label: 'After tax, per month, year 1', value: (p) => p.years[0]!.cashAfterTax / 12 },
  { label: 'Total cash invested', value: (p) => p.totalInvested },
  { label: 'Profit after the sale', value: (p) => p.profit },
  { label: 'Property return (IRR)', value: (p) => p.propertyIrr, isReturn: true },
  { label: 'Funder return (IRR)', value: (p) => p.funderIrr, isReturn: true },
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
          <td v-for="name in names" :key="name.key">{{ row.text(scenarios[name.key]) }}</td>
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
