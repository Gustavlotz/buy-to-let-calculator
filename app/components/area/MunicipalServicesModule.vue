<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import type { Place } from '../../location/googlePlaces'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule
    title="Municipal services"
    description="Electricity, refuse, roads and how well the municipality is run."
  />
</template>
