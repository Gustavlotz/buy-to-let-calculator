<script setup lang="ts">
import { computed, ref } from 'vue'
import VerdictBadge from '../components/VerdictBadge.vue'
import { formatRand, isNegative } from '../format'
import { METRICS } from '../model/metrics'
import { addProperty, deleteProperty, duplicateProperty, results } from '../model/store'
import PropertyDetail from './PropertyDetail.vue'

const emit = defineEmits<{ assumptions: [] }>()

const openId = ref<string | null>(null)
const openProperty = computed(
  () => results.value.find(({ property }) => property.id === openId.value)?.property,
)
const metrics = [METRICS.upfront, METRICS.cashAfterTax, METRICS.propertyIrr]

function open(id: string | null): void {
  openId.value = id
  window.scrollTo(0, 0)
}
</script>

<template>
  <PropertyDetail
    v-if="openProperty"
    :key="openProperty.id"
    :property="openProperty"
    @close="open(null)"
    @open="open"
    @assumptions="emit('assumptions')"
  />
  <div v-else class="stack">
    <div class="head">
      <h1>Properties</h1>
      <button type="button" class="button primary" @click="open(addProperty())">Add property</button>
    </div>
    <p v-if="results.length === 0" class="card">
      Nothing here yet. Add a property with its asking price and rent to see what it earns and costs.
    </p>
    <ul v-else>
      <li v-for="{ property, analysis } in results" :key="property.id" class="card">
        <div class="head">
          <div>
            <h2>
              <button type="button" class="link" @click="open(property.id)">
                {{ property.name || 'Unnamed property' }}
              </button>
            </h2>
            <p class="muted">
              {{
                [property.area, property.price === null ? 'No price yet' : formatRand(property.price)]
                  .filter(Boolean)
                  .join(', ')
              }}
            </p>
          </div>
          <VerdictBadge v-if="analysis" :verdict="analysis.verdict" />
          <span v-else class="badge">Needs price and rent</span>
        </div>
        <dl v-if="analysis">
          <div v-for="metric in metrics" :key="metric.label">
            <dt class="muted">{{ metric.label }}</dt>
            <dd :class="{ negative: isNegative(metric.text(analysis)) }">{{ metric.text(analysis) }}</dd>
          </div>
        </dl>
        <div class="actions">
          <button type="button" class="button" @click="open(property.id)">Edit</button>
          <button type="button" class="button" @click="duplicateProperty(property)">Duplicate</button>
          <button type="button" class="button danger" @click="deleteProperty(property)">Delete</button>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped>
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 380px), 1fr));
  gap: 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: grid;
  gap: 18px;
  align-content: space-between;
}
h2 .link {
  padding: 0;
  text-align: left;
  text-decoration: none;
  overflow-wrap: anywhere;
}
h2 .link:hover {
  text-decoration: underline;
}
dl {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 24px;
}
dd {
  font-size: 18px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
</style>
