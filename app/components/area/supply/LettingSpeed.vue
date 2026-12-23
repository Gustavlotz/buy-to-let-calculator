<script setup lang="ts">
import type { Place } from '../../../location/shared'
import AreaModule from '../AreaModule.vue'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule
    is-part
    title="How fast they let"
    description="How long homes to rent nearby stay advertised."
  />
</template>
