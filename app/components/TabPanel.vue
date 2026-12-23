<script setup lang="ts">
import { computed, ref, watch } from 'vue'

/**
 * Fills its slot the first time it is opened, so lookups wait until they are needed. After that it
 * is only hidden, which keeps their answers. `eager` fills it at once.
 */
const { name, active, eager } = defineProps<{ name: string; active: string; eager?: boolean }>()
const isActive = computed(() => name === active)
const isFilled = ref(eager)
watch(
  isActive,
  (value) => {
    if (value) isFilled.value = true
  },
  { immediate: true },
)
</script>

<template>
  <div
    v-show="isActive"
    :id="`panel-${name}`"
    class="stack"
    role="tabpanel"
    :aria-labelledby="`tab-${name}`"
  >
    <slot v-if="isFilled" />
  </div>
</template>
