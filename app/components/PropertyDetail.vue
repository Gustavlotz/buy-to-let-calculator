<script setup lang="ts">
import { computed, ref } from 'vue'
import AreaModules from './area/AreaModules.vue'
import ComparableSales from './ComparableSales.vue'
import DueDiligence from './DueDiligence.vue'
import LoanTable from './LoanTable.vue'
import LocationPicker from './LocationPicker.vue'
import LocationScores from './LocationScores.vue'
import PropertyForm from './PropertyForm.vue'
import PropertyOverrides from './PropertyOverrides.vue'
import RingFenceWarning from './RingFenceWarning.vue'
import RuleList from './RuleList.vue'
import StressTable from './StressTable.vue'
import VerdictBadge from './VerdictBadge.vue'
import WhatIf from './WhatIf.vue'
import YearChart from './YearChart.vue'
import YearTable from './YearTable.vue'
import { officialTariffs } from '../config/officialTariffs'
import { formatRand, isNegative } from '../format'
import type { Place } from '../location/shared'
import type { Property } from '../model/document'
import { METRICS, type Metric } from '../model/metrics'
import {
  acceptedWithoutSource,
  analyseProperty,
  assumptionsFor,
  deleteProperty,
  describeUnsourced,
  duplicateProperty,
  setOverride,
  unconfirmedSettings,
  updateProperty,
} from '../model/store'
import type { WhatIfValues } from '../model/whatIf'

const { property } = defineProps<{ property: Property }>()
const emit = defineEmits<{ close: []; open: [id: string]; assumptions: [] }>()

const place = ref<Place | null>(null)
const whatIf = ref<WhatIfValues>({})
const assumptions = computed(() => assumptionsFor(property))
const analysis = computed(() => {
  const { rent, ...changed } = whatIf.value
  return analyseProperty(property, { rent, assumptions: changed })
})
const base = computed(() => analysis.value?.scenarios.base)
const isTrust = computed(() => assumptions.value.owner === 'trust')
const hasPlaceholders = computed(
  () => unconfirmedSettings(property).length + acceptedWithoutSource(property).length > 0,
)
const unsourced = computed(() => describeUnsourced(property))
const listingUrl = computed(() =>
  /^https?:\/\//i.test(property.url.trim()) ? property.url.trim() : null,
)

const headline: Metric[] = [
  METRICS.cashBeforeTax,
  METRICS.cashAfterTax,
  METRICS.propertyIrr,
  METRICS.funderIrr,
]
const others: Metric[] = [
  METRICS.upfront,
  METRICS.totalInvested,
  METRICS.profit,
  METRICS.maxOffer,
  METRICS.breakEvenRent,
  METRICS.grossYield,
  METRICS.netYield,
]

const monthLines = computed(() => {
  const month = analysis.value?.month
  if (!month) return []
  return [
    { label: 'Rent collected', amount: month.rentCollected },
    { label: 'Agent commission, with VAT', amount: -month.commission },
    { label: 'Placement fee, with VAT', amount: -month.placement },
    { label: 'Levies, rates and running costs', amount: -month.runningCosts },
    { label: 'Repair allowance', amount: -month.repairAllowance },
    { label: 'Special levy allowance', amount: -month.levyAllowance },
    { label: 'Bond repayment', amount: -month.bondRepayment },
  ]
})
const upfrontLines = computed(() => {
  const upfront = base.value?.upfront
  if (!upfront) return []
  const lines = [
    { label: 'Deposit', amount: upfront.deposit },
    { label: 'Transfer duty', amount: upfront.transferDuty },
    { label: 'Transfer attorney and Deeds Office', amount: upfront.transferCosts },
    { label: 'Bond registration and bank fee', amount: upfront.bondCosts },
  ]
  if (isTrust.value) lines.push({ label: 'Trust setup', amount: upfront.trustSetup })
  return lines
})
const sundries = computed(() => {
  const { transferSundries, bondSundries } = officialTariffs
  return transferSundries + (base.value?.upfront.bondCosts ? bondSundries : 0)
})
const saleLines = computed(() => {
  const exit = base.value?.exit
  if (!exit) return []
  return [
    { label: 'Sale price', amount: exit.salePrice },
    { label: 'Selling costs', amount: -exit.sellingCosts },
    { label: 'Bond settled', amount: -exit.bondSettled },
    { label: 'Capital gains tax', amount: -exit.gainsTax },
  ]
})

function keep(): void {
  const { rent, ...changed } = whatIf.value
  if (rent !== undefined) updateProperty(property, { rent })
  if (changed.bondRatePct !== undefined) setOverride(property, 'bondRatePct', changed.bondRatePct)
  if (changed.occupancyPct !== undefined)
    setOverride(property, 'occupancyPct', changed.occupancyPct)
  whatIf.value = {}
}
function remove(): void {
  if (deleteProperty(property)) emit('close')
}
</script>

<template>
  <div class="stack">
    <div class="head">
      <div>
        <button type="button" class="link muted" @click="emit('close')">← All properties</button>
        <h1>{{ property.name || 'Unnamed property' }}</h1>
        <p class="muted">
          {{ property.area }}
          <a v-if="listingUrl" :href="listingUrl" target="_blank" rel="noopener noreferrer">
            Open listing<span class="sr-only"> in a new tab</span>
          </a>
        </p>
      </div>
      <div class="actions">
        <button type="button" class="button" @click="emit('open', duplicateProperty(property))">
          Duplicate
        </button>
        <button type="button" class="button danger" @click="remove">Delete</button>
      </div>
    </div>

    <p class="warning">
      {{ unsourced }}
      <button v-if="hasPlaceholders" type="button" class="link" @click="emit('assumptions')">
        Review assumptions
      </button>
    </p>
    <RingFenceWarning :assumptions="assumptions" />
    <DueDiligence :property="property" />
    <ComparableSales :property="property" />

    <div class="columns">
      <div class="stack">
        <PropertyForm :property="property" />
        <LocationPicker
          v-model:place="place"
          :model-value="property.placeId"
          @update:model-value="updateProperty(property, { placeId: $event })"
        />
        <AreaModules :place="place" :property="property" />
        <PropertyOverrides :property="property" />
        <LocationScores :property="property" />
      </div>

      <div v-if="!analysis || !base" class="card">
        <h2>Results</h2>
        <p class="muted">Fill in the asking price and rent to see the results.</p>
      </div>
      <div v-else class="stack">
        <WhatIf
          v-model="whatIf"
          :saved="{
            rent: property.rent ?? 0,
            bondRatePct: assumptions.bondRatePct,
            occupancyPct: assumptions.occupancyPct,
          }"
          @keep="keep"
        />

        <section class="card stack">
          <div class="head">
            <h2>Results</h2>
            <VerdictBadge :verdict="analysis.verdict" />
          </div>
          <p class="muted unsourced">{{ unsourced }}</p>
          <dl class="headline">
            <div v-for="metric in headline" :key="metric.label">
              <dt>{{ metric.label }}</dt>
              <dd :class="{ negative: isNegative(metric.text(analysis)) }">
                {{ metric.text(analysis) }}
              </dd>
              <dd class="muted">{{ metric.hint }}</dd>
            </div>
          </dl>
          <dl class="others">
            <div v-for="metric in others" :key="metric.label">
              <dt>
                {{ metric.label }} <span v-if="metric.hint" class="muted">{{ metric.hint }}</span>
                <span v-if="metric.basis" class="muted">{{ metric.basis(analysis) }}</span>
              </dt>
              <dd :class="{ negative: isNegative(metric.text(analysis)) }">
                {{ metric.text(analysis) }}
              </dd>
            </div>
          </dl>
        </section>

        <section v-if="analysis.rules.length" class="card stack">
          <h2>Your rules</h2>
          <RuleList :rules="analysis.rules" />
        </section>

        <div class="pair">
          <section class="card stack">
            <h2>Each month, year 1</h2>
            <dl class="breakdown">
              <template v-for="line in monthLines" :key="line.label">
                <dt>{{ line.label }}</dt>
                <dd>{{ formatRand(line.amount) }}</dd>
              </template>
              <dt class="total">Cash flow</dt>
              <dd class="total" :class="{ negative: analysis.month.cashFlow < 0 }">
                {{ formatRand(analysis.month.cashFlow) }}
              </dd>
            </dl>
            <p class="muted">
              If the bond rate rises one point: {{ formatRand(analysis.cashFlowRateUp) }}.
            </p>
          </section>
          <section class="card stack">
            <h2>Cash needed upfront</h2>
            <dl class="breakdown">
              <template v-for="line in upfrontLines" :key="line.label">
                <dt>{{ line.label }}</dt>
                <dd>{{ formatRand(line.amount) }}</dd>
              </template>
              <dt class="total">Total</dt>
              <dd class="total">{{ formatRand(base.upfront.total) }}</dd>
            </dl>
            <p class="muted sundries">
              The attorney costs include {{ formatRand(sundries) }} for sundries, which is an
              estimate.
            </p>
          </section>
        </div>

        <section class="card stack">
          <h2>Year by year</h2>
          <div class="pair">
            <YearChart
              title="Cash flow after tax"
              note="Per year, without the sale"
              kind="bars"
              :points="base.years.map((row) => ({ year: row.year, value: row.cashAfterTax }))"
            />
            <YearChart
              title="Equity"
              note="Property value less the bond"
              kind="line"
              :points="base.years.map((row) => ({ year: row.year, value: row.equity }))"
            />
          </div>
          <YearTable :years="base.years" :is-trust="isTrust" />
        </section>

        <section class="card stack">
          <h2>Stress test</h2>
          <StressTable :analysis="analysis" />
        </section>

        <section class="card stack">
          <h2>Sale at the end of year {{ base.years.length }}</h2>
          <dl class="breakdown">
            <template v-for="line in saleLines" :key="line.label">
              <dt>{{ line.label }}</dt>
              <dd>{{ formatRand(line.amount) }}</dd>
            </template>
            <dt class="total">Cash from the sale</dt>
            <dd class="total" :class="{ negative: base.exit.netProceeds < 0 }">
              {{ formatRand(base.exit.netProceeds) }}
            </dd>
          </dl>
        </section>

        <section v-if="isTrust" class="card stack">
          <div>
            <h2>Loan from the individual</h2>
            <p class="muted">
              {{ formatRand(base.loanUnpaid) }} is still unpaid after the sale, and
              {{ formatRand(base.trustCash) }} is left in the trust.
            </p>
          </div>
          <LoanTable :projection="base" />
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}
@media (min-width: 1000px) {
  .columns {
    grid-template-columns: 340px minmax(0, 1fr);
  }
}
.pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr));
  gap: 20px;
}
.headline {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
  gap: 18px;
}
.headline dt {
  font-size: 14px;
  color: var(--soft);
}
.headline dd:not(.muted) {
  font-family: var(--serif);
  font-size: 32px;
  line-height: 1.2;
}
.headline dd.muted {
  font-size: 13px;
}
.others > div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 7px 0;
  border-top: 1px solid var(--line);
  font-size: 15px;
}
.others dt .muted {
  display: block;
  font-size: 13px;
}
.others dd {
  font-weight: 500;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
</style>
