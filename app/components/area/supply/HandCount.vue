<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { formatDay } from '../../../format'
import type { ListingLink } from '../../../location/supply'
import type { HandCheck } from '../../../model/document'
import type { NumberLimits } from '../../../model/fields'
import NumberField from '../../NumberField.vue'
import AreaModule from '../AreaModule.vue'

/** A figure from the listing sites, which the owner looks up because the sites have no API. */
const check = defineModel<HandCheck>({ required: true })
defineSlots<{ default?: () => unknown }>()
defineProps<{
  title: string
  description: string
  label: string
  hint: string
  limits: NumberLimits
  links: ListingLink[]
}>()

const STALE_DAYS = 30
const DAY = 24 * 60 * 60 * 1000

/** The owner's own date, not the one in UTC. */
function today(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}
const isStale = computed(
  () =>
    !check.value.checkedOn ||
    Date.parse(today()) - Date.parse(check.value.checkedOn) > STALE_DAYS * DAY,
)
function save(value: number | null): void {
  check.value = { value, checkedOn: value === null ? '' : today() }
}
const dateLine = useTemplateRef<HTMLElement>('dateLine')
/** The button disappears, so the focus moves to the new date. */
function confirm(): void {
  save(check.value.value)
  dateLine.value?.focus()
}
</script>

<template>
  <AreaModule is-part :title="title" :description="description">
    <slot />
    <p v-if="links.length">
      Search Google for listings on
      <template v-for="(link, index) in links" :key="link.name">
        <template v-if="index"> or </template>
        <a :href="link.url" target="_blank" rel="noopener noreferrer"
          >{{ link.name }}<span class="sr-only"> in a new tab</span></a
        > </template
      >, then fill in what you find.
    </p>
    <p v-else>Fill in the property's area to get links to the listing sites.</p>
    <NumberField
      :model-value="check.value"
      :label="label"
      :hint="hint"
      :limits="limits"
      optional
      @update:model-value="save"
    />
    <p v-if="check.value !== null" ref="dateLine" class="muted" tabindex="-1">
      <template v-if="check.checkedOn">
        Checked by hand on {{ formatDay(check.checkedOn) }}.
      </template>
      <template v-if="isStale">
        {{ check.checkedOn ? `That is over ${STALE_DAYS} days ago` : 'The date is not known' }}, so
        look again.
        <button type="button" class="link" @click="confirm">
          It is still the same<span class="sr-only">: {{ title }}</span>
        </button>
      </template>
    </p>
  </AreaModule>
</template>
