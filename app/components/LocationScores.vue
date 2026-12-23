<script setup lang="ts">
import { computed, reactive } from 'vue'
import type { Property } from '../model/document'
import { SCORES } from '../model/fields'
import { updateScore } from '../model/store'

const { property } = defineProps<{ property: Property }>()

const rows = SCORES.map(({ key, label }) =>
  reactive({
    key,
    label,
    score: computed({
      get: () => property.scores[key].score,
      set: (score) => {
        updateScore(property, key, { score })
      },
    }),
    note: computed({
      get: () => property.scores[key].note,
      set: (note) => {
        updateScore(property, key, { note })
      },
    }),
  }),
)
</script>

<template>
  <section class="card stack">
    <div>
      <h2>Location scores</h2>
      <p class="muted">1 is poor, 5 is excellent. These do not change the returns.</p>
    </div>
    <div v-for="row in rows" :key="row.key" class="score">
      <label :for="`score-${row.key}`">{{ row.label }}</label>
      <div class="control">
        <select :id="`score-${row.key}`" v-model="row.score">
          <option :value="null">–</option>
          <option v-for="score in 5" :key="score" :value="score">{{ score }}</option>
        </select>
      </div>
      <div class="control note-field">
        <input
          v-model="row.note"
          placeholder="Evidence"
          :aria-label="`Evidence for ${row.label}`"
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
@media (min-width: 700px) {
  .score {
    grid-template-columns: 200px 76px 1fr;
  }
  .note-field {
    grid-column: auto;
  }
}
</style>
