<script setup lang="ts">
import type { Place } from '../../../location/shared'
import AreaModule from '../AreaModule.vue'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule
    is-part
    title="Rental competition now"
    description="Similar homes to rent nearby, and what they ask."
  />
</template>
