<script setup lang="ts">
import type { Place } from '../../../location/shared'
import AreaModule from '../AreaModule.vue'

defineProps<{ place: Place | null }>()
</script>

<template>
  <AreaModule
    is-part
    title="Construction on the ground"
    description="New homes being built nearby now."
  />
</template>
