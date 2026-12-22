<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import type { Place } from '../../location/googlePlaces'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule title="Transport" description="Stations, bus and taxi routes, and main roads." />
</template>
