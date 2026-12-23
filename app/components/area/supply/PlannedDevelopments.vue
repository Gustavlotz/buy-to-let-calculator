<script setup lang="ts">
import type { Place } from '../../../location/shared'
import AreaModule from '../AreaModule.vue'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule
    is-part
    title="Planned developments"
    description="New homes nearby that are proposed or approved, but not started."
  />
</template>
