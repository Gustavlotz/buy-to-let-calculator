<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import type { Place } from '../../location/googlePlaces'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule title="Jobs" description="Business areas and large employers within reach." />
</template>
