<script setup lang="ts">
import { useTemplateRef } from 'vue'

defineProps<{
  /** Names the search, also for the button, because a page can show several. */
  label: string
  status: string
  problem?: string
}>()
const emit = defineEmits<{ retry: [] }>()

const output = useTemplateRef<HTMLOutputElement>('output')
/** Trying again removes the button, so keyboard users need a new place to continue from. */
function retry(): void {
  output.value?.focus()
  emit('retry')
}
</script>

<template>
  <output ref="output" class="note" :class="{ error: problem }" tabindex="-1" :aria-label="label">{{
    problem || status
  }}</output>
  <div v-if="problem" class="actions">
    <button type="button" class="button" @click="retry">
      Try again <span class="sr-only">{{ label }}</span>
    </button>
  </div>
</template>

<style scoped>
/* An element that is hidden loses the focus. */
.note:empty:focus {
  display: block;
}
</style>
