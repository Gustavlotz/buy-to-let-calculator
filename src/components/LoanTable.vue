<script setup lang="ts">
import { computed } from 'vue'
import type { LedgerKind } from '../calc/loanLedger'
import type { Projection } from '../calc/projection'
import { formatRand } from '../format'

const props = defineProps<{ projection: Projection }>()

const KINDS: Record<LedgerKind, string> = {
  contribution: 'Money lent',
  interest: 'Interest added',
  distribution: 'Profit credited',
  repayment: 'Repaid',
}
const kinds = Object.keys(KINDS) as LedgerKind[]

/** Year 0 is the purchase; month 12 is the end of year 1. */
const rows = computed(() => {
  const { ledger, years } = props.projection
  let balance = 0
  return Array.from({ length: years.length + 1 }, (_, year) => {
    const entries = ledger.filter((entry) => Math.ceil(entry.month / 12) === year)
    balance = entries.at(-1)?.balance ?? balance
    const totals = kinds.map((kind) =>
      entries.reduce((sum, entry) => (entry.kind === kind ? sum + entry.amount : sum), 0),
    )
    return { year, totals, balance, row: years[year - 1] }
  })
})
</script>

<template>
  <div class="table-scroll" tabindex="0" role="region" aria-label="Loan by year">
    <table>
      <thead>
        <tr>
          <th scope="col">Year</th>
          <th v-for="kind in kinds" :key="kind" scope="col">{{ KINDS[kind] }}</th>
          <th scope="col">Balance</th>
          <th scope="col">Deemed donation</th>
          <th scope="col">Donations tax</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in rows" :key="item.year">
          <th scope="row">{{ item.year || 'Purchase' }}</th>
          <td v-for="(total, index) in item.totals" :key="kinds[index]">{{ formatRand(total) }}</td>
          <td>{{ formatRand(item.balance) }}</td>
          <td>{{ formatRand(item.row?.deemedDonation ?? 0) }}</td>
          <td>{{ formatRand(item.row?.donationsTax ?? 0) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
  <details>
    <summary>Every loan entry ({{ projection.ledger.length }})</summary>
    <div class="table-scroll entries" tabindex="0" role="region" aria-label="Every loan entry">
      <table>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col" class="text">Entry</th>
            <th scope="col">Amount</th>
            <th scope="col">Balance</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(entry, index) in projection.ledger" :key="index">
            <th scope="row">{{ entry.month }}</th>
            <td class="text">{{ KINDS[entry.kind] }}</td>
            <td>{{ formatRand(entry.amount) }}</td>
            <td>{{ formatRand(entry.balance) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </details>
</template>

<style scoped>
.entries {
  max-height: 340px;
  margin-top: 10px;
  overflow-y: auto;
}
</style>
