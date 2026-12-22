<script setup lang="ts">
import { computed } from 'vue'
import type { YearRow } from '../calc/projection'
import { formatRand, isNegative } from '../format'

const props = defineProps<{ years: YearRow[]; isTrust: boolean }>()

const columns = computed(() => {
  const all: { label: string; value: (row: YearRow) => number; trustOnly?: boolean }[] = [
    { label: 'Rent', value: (row) => row.rent },
    { label: 'Running costs', value: (row) => row.costs },
    { label: 'Bond interest', value: (row) => row.bondInterest },
    { label: 'Bond capital', value: (row) => row.bondCapital },
    { label: 'Cash before tax', value: (row) => row.cashBeforeTax },
    { label: 'Trust admin', value: (row) => row.trustAdmin, trustOnly: true },
    { label: 'Taxable profit', value: (row) => row.taxableProfit },
    { label: 'Tax', value: (row) => row.tax },
    { label: 'Cash after tax', value: (row) => row.cashAfterTax },
    { label: 'Property value', value: (row) => row.value },
    { label: 'Bond owed', value: (row) => row.bondBalance },
    { label: 'Equity', value: (row) => row.equity },
  ]
  return all.filter((column) => props.isTrust || !column.trustOnly)
})
</script>

<template>
  <div class="table-scroll" tabindex="0" role="region" aria-label="Figures for each year">
    <table>
      <thead>
        <tr>
          <th scope="col">Year</th>
          <th v-for="column in columns" :key="column.label" scope="col">{{ column.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in years" :key="row.year">
          <th scope="row">{{ row.year }}</th>
          <td
            v-for="column in columns"
            :key="column.label"
            :class="{ negative: isNegative(formatRand(column.value(row))) }"
          >
            {{ formatRand(column.value(row)) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
