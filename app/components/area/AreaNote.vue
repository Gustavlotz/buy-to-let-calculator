<script setup lang="ts">
import { useId } from 'vue'

/** What the owner found out about the area, saved with the property. */
const note = defineModel<string>({ required: true })
defineProps<{ label: string; placeholder: string }>()
const id = useId()
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <div class="control">
      <textarea :id="id" v-model="note" rows="3" :placeholder="placeholder" />
    </div>
  </div>
</template>

<style scoped>
.field {
  margin-top: 8px;
}
</style>
