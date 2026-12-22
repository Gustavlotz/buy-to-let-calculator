<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import type { Place } from '../../location/googlePlaces'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule
    title="Safety"
    description="Reported crime in the area and the nearest police station."
  />
</template>
