<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import AreaNote from './AreaNote.vue'
import HandCount from './supply/HandCount.vue'
import HomesForSale from './supply/HomesForSale.vue'
import LettingSpeed from './supply/LettingSpeed.vue'
import NewDevelopments from './supply/NewDevelopments.vue'
import type { Place } from '../../location/shared'
import { listingLinks } from '../../location/supply'
import type { HandCheck, Property } from '../../model/document'
import { SUPPLY_LIMITS, type SupplyKey } from '../../model/fields'

const props = defineProps<{
  place: Place | null
  /** The suburb as the owner typed it, for the listing searches. */
  area: string
}>()
const notes = defineModel<string>('notes', { required: true })
const checks = defineModel<Property['supplyChecks']>('checks', { required: true })

const linksFor = (kind: 'to rent' | 'for sale') =>
  props.area.trim() ? listingLinks(kind, props.area.trim()) : []

const COUNTS = [
  {
    key: 'toLet',
    kind: 'to rent',
    title: 'Rental competition now',
    description: 'Similar homes to let nearby, which compete for the same tenants.',
    label: 'Number of similar units to let',
    hint: 'Same suburb, type and bedrooms, at about the same rent',
  },
  {
    key: 'daysToLet',
    kind: 'to rent',
    title: 'How fast they let',
    description: 'How long homes there take to find a tenant, and agents who can tell you more.',
    label: 'Typical days to find a tenant',
    hint: 'For a similar home, from a letting agent or the dates on the listings',
  },
  {
    key: 'forSale',
    kind: 'for sale',
    title: 'Units for sale',
    description: 'Similar homes for sale nearby, which compete when you sell.',
    label: 'Number of similar units for sale',
    hint: 'Same suburb, type and bedrooms, at about the same price',
  },
] as const
function save(key: SupplyKey, check: HandCheck): void {
  checks.value = { ...checks.value, [key]: check }
}
</script>

<template>
  <AreaModule
    title="Supply and new developments"
    description="What this property competes with now, and what is being added nearby."
  >
    <HandCount
      v-for="{ key, kind, ...text } in COUNTS"
      :key="key"
      v-bind="text"
      :limits="SUPPLY_LIMITS[key]"
      :links="linksFor(kind)"
      :model-value="checks[key]"
      @update:model-value="save(key, $event)"
    >
      <LettingSpeed v-if="key === 'daysToLet'" :place="place" />
      <HomesForSale v-else-if="key === 'forSale'" :place="place" />
    </HandCount>
    <NewDevelopments :place="place" />
    <AreaNote
      v-model="notes"
      label="What you know about supply there"
      placeholder="Similar units to let, how long they stand empty, new blocks planned or being built"
    />
  </AreaModule>
</template>
