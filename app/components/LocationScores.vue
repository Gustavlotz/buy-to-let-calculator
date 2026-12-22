<script setup lang="ts">
import type { Property } from '../model/document'
import { SCORES } from '../model/fields'

defineProps<{ property: Property }>()
</script>

<template>
  <section class="card stack">
    <div>
      <h2>Location scores</h2>
      <p class="muted">1 is poor, 5 is excellent. These do not change the returns.</p>
    </div>
    <div v-for="{ key, label } in SCORES" :key="key" class="score">
      <label :for="`score-${key}`">{{ label }}</label>
      <div class="control">
        <select :id="`score-${key}`" v-model="property.scores[key].score">
          <option :value="null">–</option>
          <option v-for="score in 5" :key="score" :value="score">{{ score }}</option>
        </select>
      </div>
      <div class="control note-field">
        <input
          v-model="property.scores[key].note"
          placeholder="Evidence"
          :aria-label="`Evidence for ${label}`"
          autocomplete="off"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.score {
  display: grid;
  grid-template-columns: 1fr 76px;
  align-items: center;
  gap: 6px 12px;
  font-size: 15px;
}
.note-field {
  grid-column: 1 / -1;
}
</style>
