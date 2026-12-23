<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import AreaNote from './AreaNote.vue'
import ConstructionNearby from './supply/ConstructionNearby.vue'
import LettingSpeed from './supply/LettingSpeed.vue'
import PlannedDevelopments from './supply/PlannedDevelopments.vue'
import RentalCompetition from './supply/RentalCompetition.vue'
import UnitsForSale from './supply/UnitsForSale.vue'
import type { Place } from '../../location/shared'

defineProps<{ place: Place | null }>()
const notes = defineModel<string>('notes', { required: true })
</script>

<template>
  <AreaModule
    title="Supply and new developments"
    description="What this property competes with now, and what is being added nearby."
  >
    <RentalCompetition :place="place" />
    <LettingSpeed :place="place" />
    <UnitsForSale :place="place" />
    <PlannedDevelopments :place="place" />
    <ConstructionNearby :place="place" />
    <AreaNote
      v-model="notes"
      label="What you know about supply there"
      placeholder="Similar units to let, how long they stand empty, new blocks planned or being built"
    />
  </AreaModule>
</template>
