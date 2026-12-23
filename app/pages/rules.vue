<script setup lang="ts">
import NumberField from '../components/NumberField.vue'
import { RULE_LIMITS, SCENARIO_LIMITS } from '../model/fields'
import { doc } from '../model/store'

const limits = [
  {
    key: 'availableCash',
    label: 'Cash available for this purchase',
    hint: 'Used by the reserve and bad case rules.',
  },
  { key: 'maxUpfront', label: 'Maximum upfront cash' },
  {
    key: 'maxMonthlyShortfall',
    label: 'Maximum monthly shortfall',
    hint: 'Average in year 1, after tax and trust admin.',
  },
  {
    key: 'minIrrPct',
    label: 'Minimum property return (IRR)',
    hint: 'Counts the equity you still hold after the bond term.',
  },
  {
    key: 'minReserve',
    label: 'Minimum cash reserve',
    hint: 'What must be left after the upfront costs.',
  },
] as const

const scenarios = [
  { key: 'bad', label: 'Bad case' },
  { key: 'best', label: 'Good case' },
] as const
const fields = [
  { key: 'rateChangePct', label: 'Bond rate change' },
  { key: 'emptyMonths', label: 'Empty months at the start of year 1' },
  { key: 'specialLevy', label: 'Special levy in month 1' },
] as const
</script>

<template>
  <div class="stack">
    <h1>Rules and stress</h1>
    <section class="card stack">
      <div>
        <h2>Your rules</h2>
        <p class="muted">Leave a limit blank to switch that rule off.</p>
      </div>
      <div class="fields">
        <NumberField
          v-for="limit in limits"
          :key="limit.key"
          v-model="doc.rules.limits[limit.key]"
          :label="limit.label"
          :hint="'hint' in limit ? limit.hint : undefined"
          :limits="RULE_LIMITS[limit.key]"
          optional
        />
      </div>
      <label class="check">
        <input v-model="doc.rules.limits.mustSurviveBad" type="checkbox" />
        <span>
          Must survive the bad case
          <span class="muted explain">
            You cover each month up to the maximum shortfall. Anything above it comes from the cash
            left after buying, which must not run out.
          </span>
        </span>
      </label>
    </section>

    <section v-for="scenario in scenarios" :key="scenario.key" class="card stack">
      <h2>{{ scenario.label }}</h2>
      <div class="fields">
        <NumberField
          v-for="field in fields"
          :key="field.key"
          :model-value="doc.rules.stress[scenario.key][field.key]"
          :label="field.label"
          :limits="SCENARIO_LIMITS[field.key]"
          @update:model-value="doc.rules.stress[scenario.key][field.key] = $event ?? 0"
        />
      </div>
    </section>
    <p class="muted">
      Growth in rent, costs and property value for each case is set under Assumptions. If the normal
      figure is worse than the bad one, the bad case uses the normal figure. The good case works the
      same way. The normal case has no extra stress.
    </p>
  </div>
</template>

<style scoped>
.explain {
  display: block;
}
</style>
