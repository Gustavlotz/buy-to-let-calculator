<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Analysis } from '../calc/analyse'
import VerdictBadge from '../components/VerdictBadge.vue'
import { formatRand, isNegative } from '../format'
import { describeMissing, describeReview, describeUnchecked } from '../model/checklist'
import { SCORES } from '../model/fields'
import { METRICS, describeRule, type Metric } from '../model/metrics'
import { describeUnsourced, results, type PropertyResult } from '../model/store'

// Keeps the ticked properties and the sort order while other pages are open.
definePageMeta({ keepalive: true })

const MAX = 5
interface Column extends PropertyResult {
  analysis: Analysis
}

const available = computed(() => results.value.filter((r): r is Column => r.analysis !== null))
/** Null until the user picks, which means the first five. */
const picked = ref<string[] | null>(null)
const chosen = computed(() => {
  const ids = available.value.map(({ property }) => property.id)
  return picked.value ? picked.value.filter((id) => ids.includes(id)) : ids.slice(0, MAX)
})
function toggle(id: string): void {
  picked.value = chosen.value.includes(id)
    ? chosen.value.filter((other) => other !== id)
    : [...chosen.value, id]
}

const SORTS: Record<string, { label: string; metric?: Metric }> = {
  irr: { label: 'Property return, highest first', metric: METRICS.propertyIrr },
  cash: { label: 'Cash flow after tax, highest first', metric: METRICS.cashAfterTax },
  list: { label: 'Order in the list' },
}
const sort = ref('irr')
const columns = computed(() => {
  const shown = available.value.filter(({ property }) => chosen.value.includes(property.id))
  const metric = SORTS[sort.value]?.metric
  if (!metric) return shown
  const value = (column: Column) => metric.value(column.analysis) ?? -Infinity
  return shown.sort((a, b) => (value(a) === value(b) ? 0 : value(b) - value(a)))
})

const metrics: Metric[] = Object.values(METRICS)
/** Rules are the same for every property, so the first column lists them all. */
const ruleKeys = computed(() => columns.value[0]?.analysis.rules.map((rule) => rule.key) ?? [])
const ruleOf = (column: Column, key: string) =>
  column.analysis.rules.find((rule) => rule.key === key)!
</script>

<template>
  <div class="stack">
    <h1>Compare</h1>
    <p v-if="available.length === 0" class="card">
      Properties appear here once they have an asking price and rent.
    </p>
    <template v-else>
      <div class="card controls">
        <fieldset>
          <legend class="muted">Show up to {{ MAX }} properties</legend>
          <label v-for="{ property } in available" :key="property.id" class="check">
            <input
              type="checkbox"
              :checked="chosen.includes(property.id)"
              :disabled="!chosen.includes(property.id) && chosen.length >= MAX"
              @change="toggle(property.id)"
            />
            <span>{{ property.name || 'Unnamed property' }}</span>
          </label>
        </fieldset>
        <div class="field">
          <label for="sort">Sort by</label>
          <div class="control">
            <select id="sort" v-model="sort">
              <option v-for="(option, key) in SORTS" :key="key" :value="key">
                {{ option.label }}
              </option>
            </select>
          </div>
        </div>
      </div>

      <div v-if="columns.length" class="card">
        <div class="table-scroll" tabindex="0" role="region" aria-label="Comparison">
          <table>
            <thead>
              <tr>
                <th scope="col"><span class="sr-only">Figure</span></th>
                <th v-for="{ property, analysis } in columns" :key="property.id" scope="col">
                  <span class="name">{{ property.name || 'Unnamed property' }}</span>
                  <VerdictBadge :verdict="analysis.verdict" />
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Overall verdict</th>
                <td v-for="{ property, review } in columns" :key="property.id" class="verdict">
                  <VerdictBadge :verdict="review.verdict" :label="describeReview(review)" />
                  <span class="muted">{{ describeMissing(review) }}</span>
                </td>
              </tr>
              <tr>
                <th scope="row">Figures without a source</th>
                <td v-for="{ property } in columns" :key="property.id" class="unsourced">
                  {{ describeUnsourced(property) }}
                </td>
              </tr>
              <tr>
                <th scope="row">Checks not done</th>
                <td v-for="{ property, review } in columns" :key="property.id">
                  {{ describeUnchecked(review) }}
                </td>
              </tr>
              <tr>
                <th scope="row">Concerns</th>
                <td v-for="{ property, review } in columns" :key="property.id">
                  {{ review.concerns }}
                </td>
              </tr>
              <tr>
                <th scope="row">Asking price</th>
                <td v-for="{ property } in columns" :key="property.id">
                  {{ formatRand(property.price!) }}
                </td>
              </tr>
              <tr v-for="metric in metrics" :key="metric.label">
                <th scope="row">{{ metric.label }}</th>
                <td
                  v-for="{ property, analysis } in columns"
                  :key="property.id"
                  :class="{ negative: isNegative(metric.text(analysis)) }"
                >
                  {{ metric.text(analysis) }}
                  <span v-if="metric.basis" class="muted basis">{{ metric.basis(analysis) }}</span>
                </td>
              </tr>
            </tbody>
            <tbody v-if="ruleKeys.length">
              <tr class="section">
                <th scope="row">Your rules</th>
                <td :colspan="columns.length" />
              </tr>
              <tr v-for="key in ruleKeys" :key="key">
                <th scope="row">{{ describeRule(ruleOf(columns[0]!, key)).label }}</th>
                <td
                  v-for="column in columns"
                  :key="column.property.id"
                  class="rule"
                  :class="ruleOf(column, key).status"
                >
                  <strong>{{
                    { pass: '✓ Pass', fail: '✕ Fail', incomplete: '? Needs limits' }[
                      ruleOf(column, key).status
                    ]
                  }}</strong>
                  {{ describeRule(ruleOf(column, key)).detail }}
                </td>
              </tr>
            </tbody>
            <tbody>
              <tr class="section">
                <th scope="row">Location scores, out of 5</th>
                <td :colspan="columns.length" />
              </tr>
              <tr v-for="{ key, label } in SCORES" :key="key">
                <th scope="row">{{ label }}</th>
                <td v-for="{ property } in columns" :key="property.id" class="score">
                  {{ property.scores[key].score ?? '–' }}
                  <span class="muted">{{ property.scores[key].note }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <p v-else class="card">Tick at least one property to compare.</p>
    </template>
  </div>
</template>

<style scoped>
.controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 16px 32px;
}
fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
th:first-child {
  min-width: 125px;
}
th:not(:first-child),
td {
  min-width: 150px;
}
.name {
  display: block;
  margin-bottom: 6px;
  color: var(--ink);
  font-size: 16px;
  overflow-wrap: anywhere;
}
.section th {
  padding-top: 24px;
  color: var(--ink);
  font-weight: 600;
}
.basis {
  display: block;
}
.rule,
.score,
.unsourced,
.verdict {
  white-space: normal;
}
.rule strong,
.score .muted,
.verdict .muted {
  display: block;
}
.rule.pass {
  background: var(--positive-soft);
}
.rule.fail {
  background: var(--negative-soft);
}
.rule.pass strong {
  color: var(--positive);
}
.rule.fail strong {
  color: var(--negative);
}
</style>
