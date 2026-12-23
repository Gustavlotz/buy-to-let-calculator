<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import NumberField from './NumberField.vue'
import { formatDay, formatPercent, formatRand, localToday } from '../format'
import { FIRST_SALE_DATE, MIN_SALES, isCounted, summariseSales } from '../model/comparableSales'
import type { Property } from '../model/document'
import { PROPERTY_LIMITS } from '../model/fields'
import { addSale, removeSale, updateProperty, updateSale } from '../model/store'

const { property } = defineProps<{ property: Property }>()

const summary = computed(() => summariseSales(property))
const useSalesValue = computed({
  get: () => property.useSalesValue,
  set: (value) => {
    updateProperty(property, { useSalesValue: value })
  },
})
const perM2 = (value: number): string => `${formatRand(value)} per m²`

/** "Asking price: R20 000 per m², 5,0% above the median and within the range." */
const comparison = computed(() => {
  const { asking, result } = summary.value
  if (!result) return ''
  if (asking === null) {
    return 'Fill in the asking price and floor size to compare them with these sales.'
  }
  const gap = asking / result.median - 1
  const side = gap < 0 ? 'below' : 'above'
  let range = 'within'
  if (asking < result.low) range = 'below'
  else if (asking > result.high) range = 'above'
  const fromMedian = Math.abs(gap) < 0.0005 ? 'equal to' : `${formatPercent(Math.abs(gap))} ${side}`
  return `Asking price: ${perM2(asking)}, ${fromMedian} the median and ${range} the range.`
})
const offerNote = computed(() => {
  const { marketValue, result } = summary.value
  if (marketValue !== null) {
    return `The median gives a market value of ${formatRand(marketValue)}. It is an estimate, not a valuation.`
  }
  const missing = result ? 'the floor size is missing' : 'there is not enough evidence'
  return `The maximum offer uses the asking price, because ${missing}.`
})

const section = ref<HTMLElement>()
/** Keeps the keyboard position: the next sale, the last one, or "Add sale". */
async function remove(id: string, index: number): Promise<void> {
  removeSale(property, id)
  await nextTick()
  const buttons = [...(section.value?.querySelectorAll<HTMLElement>('.sale button') ?? [])]
  const next = buttons[index] ?? buttons.at(-1)
  ;(next ?? section.value?.querySelector<HTMLElement>('.actions button'))?.focus()
}

const textOf = (event: Event): string => (event.target as HTMLInputElement).value
</script>

<template>
  <section ref="section" class="card stack" aria-labelledby="comparable-sales">
    <h2 id="comparable-sales">Comparable sales</h2>
    <p class="muted">
      Enter sales by hand. A sale counts once it has a price, floor size and past date.
    </p>

    <div
      v-for="(sale, index) in property.comparableSales"
      :key="sale.id"
      class="sale"
      role="group"
      :aria-label="`Sale ${index + 1}`"
    >
      <div class="fields">
        <NumberField
          label="Sale price"
          :model-value="sale.price"
          :limits="PROPERTY_LIMITS.price"
          optional
          @update:model-value="updateSale(sale, { price: $event })"
        />
        <NumberField
          label="Size"
          :model-value="sale.size"
          :limits="PROPERTY_LIMITS.size"
          optional
          @update:model-value="updateSale(sale, { size: $event })"
        />
        <div class="field">
          <label :for="`${sale.id}-date`">Date sold</label>
          <div class="control">
            <input
              :id="`${sale.id}-date`"
              type="date"
              :min="FIRST_SALE_DATE"
              :max="localToday()"
              :value="sale.date"
              @input="updateSale(sale, { date: textOf($event) })"
            />
          </div>
        </div>
        <div class="field">
          <label :for="`${sale.id}-complex`">Same complex</label>
          <div class="control">
            <select
              :id="`${sale.id}-complex`"
              :value="sale.sameComplex ? 'yes' : 'no'"
              @change="updateSale(sale, { sameComplex: textOf($event) === 'yes' })"
            >
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label :for="`${sale.id}-source`">Source</label>
          <div class="control">
            <input
              :id="`${sale.id}-source`"
              autocomplete="off"
              :value="sale.source"
              @input="updateSale(sale, { source: textOf($event) })"
            />
          </div>
        </div>
      </div>
      <div class="head">
        <span class="muted">
          <template v-if="!isCounted(sale)">Not counted yet.</template>
          <template v-if="!sale.source.trim()"> No source.</template>
        </span>
        <button type="button" class="link" @click="remove(sale.id, index)">
          Remove<span class="sr-only"> sale {{ index + 1 }}</span>
        </button>
      </div>
    </div>
    <div class="actions">
      <button type="button" class="button" @click="addSale(property)">Add sale</button>
    </div>

    <output class="summary" aria-label="Result of the comparable sales">
      <template v-if="summary.result">
        <strong>Median: {{ perM2(summary.result.median) }}</strong>
        <span>
          Range: {{ formatRand(summary.result.low) }} to {{ perM2(summary.result.high) }}.
        </span>
        <span>{{ comparison }}</span>
      </template>
      <strong v-else>Not enough evidence: {{ summary.counted }} of {{ MIN_SALES }} sales</strong>
      <span class="muted">
        {{ summary.counted }} counted, {{ summary.sameComplex }} in the same complex,
        {{ summary.withoutSource }} without a source, {{ summary.notCounted }} not counted.
        <template v-if="summary.result">
          Sold from {{ formatDay(summary.result.firstDate) }} to
          {{ formatDay(summary.result.lastDate) }}. Prices are not adjusted for time.
        </template>
      </span>
    </output>

    <div>
      <label class="check">
        <input id="use-sales-value" v-model="useSalesValue" type="checkbox" />
        <span>Use the median as the market value in the maximum offer</span>
      </label>
      <p class="muted offer">
        {{ offerNote }} The returns and the verdict always use the asking price.
      </p>
    </div>
  </section>
</template>

<style scoped>
.sale {
  display: grid;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}
.sale .fields {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
}
.summary {
  display: grid;
  gap: 4px;
}
.offer {
  margin-top: 6px;
}
</style>
