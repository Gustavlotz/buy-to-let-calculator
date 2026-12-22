<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import type { Place } from '../../location/googlePlaces'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule title="Water" description="Supply interruptions, restrictions and water quality." />
</template>
