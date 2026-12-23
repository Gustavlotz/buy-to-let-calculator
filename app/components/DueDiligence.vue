<script setup lang="ts">
import { computed } from 'vue'
import ChecklistItem from './ChecklistItem.vue'
import ReviewSummary from './ReviewSummary.vue'
import {
  CHECK_GROUPS,
  NO_BODY_CORPORATE,
  checklistInUse,
  countChecks,
  describeCounts,
} from '../model/checklist'
import type { Property } from '../model/document'
import { reviewProperty, updateProperty } from '../model/store'

const { property } = defineProps<{ property: Property }>()

const noBodyCorporate = computed({
  get: () => property.noBodyCorporate,
  set: (value) => {
    updateProperty(property, { noBodyCorporate: value })
  },
})
const review = computed(() => reviewProperty(property))
const groups = computed(() =>
  CHECK_GROUPS.map((group) => ({
    ...group,
    counts: describeCounts(
      countChecks(
        checklistInUse(property),
        group.checks.map(({ key }) => key),
      ),
    ),
  })),
)
</script>

<template>
  <section class="card stack" aria-labelledby="due-diligence">
    <div class="head">
      <h2 id="due-diligence">Due diligence</h2>
      <ReviewSummary :review="review" />
    </div>
    <p class="muted">
      The verdict combines these checks with your rules, using the saved figures. Costs entered here
      do not change the results.
    </p>
    <label class="check">
      <input id="no-body-corporate" v-model="noBodyCorporate" type="checkbox" />
      <span>{{ NO_BODY_CORPORATE }}</span>
    </label>
    <div class="groups">
      <details v-for="group in groups" :key="group.title">
        <summary>
          <strong>{{ group.title }}</strong>
          <span class="muted">{{ group.counts }}</span>
        </summary>
        <ChecklistItem
          v-for="{ key, label } in group.checks"
          :key="key"
          :property="property"
          :check-key="key"
          :label="label"
        />
      </details>
    </div>
  </section>
</template>

<style scoped>
.groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 12px 32px;
  align-items: start;
}
summary strong {
  margin-right: 8px;
  font-weight: 600;
}
</style>
