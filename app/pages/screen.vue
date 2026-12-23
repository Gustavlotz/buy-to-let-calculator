<script setup lang="ts">
import { computed } from 'vue'
import NumberField from '../components/NumberField.vue'
import SettingField from '../components/SettingField.vue'
import VerdictBadge from '../components/VerdictBadge.vue'
import { formatInput, formatRand, isNegative } from '../format'
import { PROPERTY_LIMITS, SETTINGS } from '../model/fields'
import { METRICS, VERDICTS } from '../model/metrics'
import { missingFigures, missingLimits } from '../model/missing'
import { agentEmailLink, clearDraft, draft, saveDraft } from '../model/screening'
import {
  analyseProperty,
  describeUnsourced,
  doc,
  setOverride,
  updateProperty,
} from '../model/store'

const money = [
  { key: 'price', label: 'Asking price' },
  { key: 'rent', label: 'Rent per month' },
  { key: 'levies', label: 'Levies per month' },
  { key: 'rates', label: 'Rates and taxes per month' },
] as const
const settings = SETTINGS.filter(({ key }) =>
  ['depositPct', 'commissionPct', 'placementPct'].includes(key),
)

const name = computed({
  get: () => draft.value.name,
  set: (value) => {
    updateProperty(draft.value, { name: value })
  },
})
const analysis = computed(() => analyseProperty(draft.value))
const missing = computed(() => missingFigures(draft.value).join(', '))
const limits = computed(() => missingLimits(doc.value.rules.limits).join(', '))

const figures = computed(() => {
  if (!analysis.value) return []
  const { rateChangePct, emptyMonths, specialLevy } = doc.value.rules.stress.bad
  const badYear = analysis.value.scenarios.bad.years[0]!.cashBeforeTax
  return [
    {
      label: METRICS.cashBeforeTax.label,
      text: METRICS.cashBeforeTax.text(analysis.value),
      hint: METRICS.cashBeforeTax.hint,
    },
    {
      label: 'Bad year, in total',
      text: formatRand(badYear),
      hint: `Year 1 before tax and trust admin. Empty months: ${emptyMonths}. Bond rate change: ${formatInput(rateChangePct)} points. Special levy: ${formatRand(specialLevy)}.`,
    },
  ]
})

const summary = computed(() => {
  if (!analysis.value) return ''
  const { label, text } = METRICS.cashBeforeTax
  return `${VERDICTS[analysis.value.verdict].label}. ${label}: ${text(analysis.value)}`
})
</script>

<template>
  <div class="stack">
    <div>
      <h1>Quick screen</h1>
      <p class="muted">Nothing is saved until you choose "Save property".</p>
    </div>
    <section :key="draft.id" class="card stack" aria-label="Figures">
      <div class="fields">
        <div class="field">
          <label for="screen-name">Name or address</label>
          <div class="control">
            <input id="screen-name" v-model="name" autocomplete="off" />
          </div>
        </div>
        <NumberField
          v-for="field in money"
          :key="field.key"
          :label="field.label"
          :model-value="draft[field.key]"
          :limits="PROPERTY_LIMITS[field.key]"
          optional
          @update:model-value="updateProperty(draft, { [field.key]: $event })"
        />
        <SettingField
          v-for="setting in settings"
          :key="setting.key"
          :setting="setting"
          :value="draft.overrides[setting.key]"
          :shared="doc.assumptions[setting.key]"
          @change="setOverride(draft, setting.key, $event)"
        />
      </div>
      <p class="muted">Leave a percentage blank to use the shared assumption shown in it.</p>
      <div class="actions">
        <button
          type="button"
          class="button primary"
          @click="navigateTo(`/properties/${encodeURIComponent(saveDraft())}`)"
        >
          Save property
        </button>
        <a class="button" :href="agentEmailLink(draft)">Email agent</a>
        <button type="button" class="button" @click="clearDraft">Clear</button>
      </div>
      <p class="muted">
        "Email agent" opens a draft in your email app. You choose whether to send it.
      </p>
    </section>

    <section class="card stack" aria-label="Result">
      <div class="head">
        <h2>Result</h2>
        <VerdictBadge v-if="analysis" :verdict="analysis.verdict" />
      </div>
      <output class="sr-only" aria-label="Result summary">{{ summary }}</output>
      <p v-if="!analysis">Fill in the asking price and rent to see the result.</p>
      <template v-else>
        <p v-if="missing" class="warning">
          Not counted: {{ missing }}. The real result is lower unless they are R0.
        </p>
        <p v-if="limits">
          The verdict also needs: {{ limits }}. <NuxtLink to="/rules">Set your rules</NuxtLink>
        </p>
        <dl>
          <div v-for="figure in figures" :key="figure.label">
            <dt>{{ figure.label }}</dt>
            <dd class="figure" :class="{ negative: isNegative(figure.text) }">{{ figure.text }}</dd>
            <dd class="muted">{{ figure.hint }}</dd>
          </div>
        </dl>
        <p class="muted">
          {{ describeUnsourced(draft) }} All other costs come from your shared assumptions. The
          verdict covers your calculator rules only, not the due diligence checklist, and assumes
          the property is not a new build.
        </p>
      </template>
    </section>
  </div>
</template>

<style scoped>
a.button {
  display: inline-flex;
  align-items: center;
  text-decoration: none;
}
dl {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 18px;
}
.figure {
  font-family: var(--serif);
  font-size: 32px;
  line-height: 1.2;
}
</style>
