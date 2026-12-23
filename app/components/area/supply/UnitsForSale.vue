<script setup lang="ts">
import type { Place } from '../../../location/shared'
import AreaModule from '../AreaModule.vue'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule
    is-part
    title="Units for sale"
    description="Similar homes for sale nearby, and what they ask."
  />
</template>
