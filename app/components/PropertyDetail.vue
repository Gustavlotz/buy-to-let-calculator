<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import AreaModules from './area/AreaModules.vue'
import ComparableSales from './ComparableSales.vue'
import DueDiligence from './DueDiligence.vue'
import LoanTable from './LoanTable.vue'
import LocationPicker from './LocationPicker.vue'
import LocationScores from './LocationScores.vue'
import OutdatedRates from './OutdatedRates.vue'
import PropertyForm from './PropertyForm.vue'
import PropertyOverrides from './PropertyOverrides.vue'
import RingFenceWarning from './RingFenceWarning.vue'
import RuleList from './RuleList.vue'
import StressTable from './StressTable.vue'
import TabBar from './TabBar.vue'
import TabPanel from './TabPanel.vue'
import VerdictBadge from './VerdictBadge.vue'
import WhatIf from './WhatIf.vue'
import YearChart from './YearChart.vue'
import YearTable from './YearTable.vue'
import { PROPERTY_TABS, type PropertyTab } from './propertyTabs'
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

const tab = defineModel<PropertyTab>('tab', { default: 'property' })

const place = ref<Place | null>(null)
const whatIf = ref<WhatIfValues>({})
const assumptions = computed(() => assumptionsFor(property))
const analysis = computed(() => {
  const { rent, ...changed } = whatIf.value
  return analyseProperty(property, { rent, assumptions: changed })
})
const base = computed(() => analysis.value?.scenarios.base)
const isTrust = computed(() => assumptions.value.owner === 'trust')
const tabs = computed(() => PROPERTY_TABS.filter(({ key }) => key !== 'loan' || isTrust.value))
/** The loan tab goes away when the property is not bought by a trust. */
const openTab = computed({
  get: () => (tabs.value.some(({ key }) => key === tab.value) ? tab.value : 'property'),
  set: (key) => {
    tab.value = key
  },
})
const RESULT_TABS: Set<PropertyTab> = new Set(['results', 'years', 'stress', 'loan'])
const AREA_TABS: Set<PropertyTab> = new Set([
  'schools',
  'transport',
  'travel',
  'jobs',
  'safety',
  'water',
  'municipal',
  'supply',
])
const showsResults = computed(() => RESULT_TABS.has(openTab.value))
const needsPlace = computed(() => AREA_TABS.has(openTab.value) && !place.value)
const tabBar = useTemplateRef<{ focus: (key: PropertyTab) => void }>('tabBar')
/** The button that was pressed goes away, so the keyboard position moves to the tab it opens. */
function goToLocation(): void {
  openTab.value = 'property'
  tabBar.value?.focus('property')
}
const hasPlaceholders = computed(
  () => unconfirmedSettings(property).length + acceptedWithoutSource(property).length > 0,
)
const unsourced = computed(() => describeUnsourced(property))
const listingUrl = computed(() =>
  /^https?:\/\//i.test(property.url.trim()) ? property.url.trim() : null,
)

const headline: Metric[] = [METRICS.cashBeforeTax, METRICS.cashAfterTax, METRICS.propertyIrr]
const others: Metric[] = [
  METRICS.upfront,
  METRICS.totalInvested,
  METRICS.equity,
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
    { label: 'Management commission, with VAT', amount: -month.commission },
    { label: 'Placement fee, with VAT', amount: -month.placement },
    { label: 'Maintenance and repairs', amount: -month.maintenance },
    { label: 'Levies, rates and running costs', amount: -month.runningCosts },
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

function keep(): void {
  const { rent, ...changed } = whatIf.value
  if (rent !== undefined) updateProperty(property, { rent })
  if (changed.bondRatePct !== undefined) setOverride(property, 'bondRatePct', changed.bondRatePct)
  if (changed.vacancyPct !== undefined) setOverride(property, 'vacancyPct', changed.vacancyPct)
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
    <OutdatedRates :property="property" />
    <RingFenceWarning :assumptions="assumptions" />
    <TabBar ref="tabBar" v-model="openTab" :tabs="tabs" label="Parts of this property" />
    <p v-if="needsPlace" class="warning">
      {{
        property.placeId
          ? 'The location is not loaded. The Property tab shows why.'
          : 'Choose a location to see what is around it. Notes can be kept without one.'
      }}
      <button type="button" class="link" @click="goToLocation">Go to the location</button>
    </p>

    <!-- Eager, because the location picker looks up the place that the area tabs need. -->
    <TabPanel name="property" :active="openTab" eager>
      <PropertyForm :property="property" />
      <LocationPicker
        v-model:place="place"
        :model-value="property.placeId"
        @update:model-value="updateProperty(property, { placeId: $event })"
      />
    </TabPanel>
    <template v-if="analysis && base">
      <WhatIf
        v-if="showsResults"
        v-model="whatIf"
        :saved="{
          rent: property.rent ?? 0,
          bondRatePct: assumptions.bondRatePct,
          vacancyPct: assumptions.vacancyPct,
        }"
        @keep="keep"
      />
      <TabPanel name="results" :active="openTab">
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
      </TabPanel>
      <TabPanel name="years" :active="openTab">
        <section class="card stack">
          <h2>Year by year</h2>
          <div class="pair">
            <YearChart
              title="Cash flow after tax"
              note="Per year"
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
      </TabPanel>
      <TabPanel name="stress" :active="openTab">
        <section class="card stack">
          <h2>Stress test</h2>
          <StressTable :analysis="analysis" />
        </section>
      </TabPanel>
      <TabPanel v-if="isTrust" name="loan" :active="openTab">
        <section class="card stack">
          <div>
            <h2>Loan from the individual</h2>
            <p class="muted">
              {{ formatRand(base.loanUnpaid) }} is still unpaid after year {{ base.years.length }},
              and {{ formatRand(base.trustCash) }} is left in the trust.
            </p>
          </div>
          <LoanTable :projection="base" />
        </section>
      </TabPanel>
    </template>
    <div
      v-else-if="showsResults"
      :id="`panel-${openTab}`"
      class="card"
      role="tabpanel"
      :aria-labelledby="`tab-${openTab}`"
    >
      <h2>Results</h2>
      <p class="muted">Fill in the asking price and rent on the Property tab to see the results.</p>
    </div>
    <TabPanel name="checks" :active="openTab">
      <DueDiligence :property="property" />
    </TabPanel>
    <TabPanel name="sales" :active="openTab">
      <ComparableSales :property="property" />
    </TabPanel>
    <AreaModules :place="place" :property="property" :tab="openTab" />
    <TabPanel name="scores" :active="openTab">
      <LocationScores :property="property" />
    </TabPanel>
    <TabPanel name="overrides" :active="openTab">
      <PropertyOverrides :property="property" />
    </TabPanel>
  </div>
</template>

<style scoped>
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
