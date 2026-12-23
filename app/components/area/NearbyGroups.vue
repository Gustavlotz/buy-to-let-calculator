<script setup lang="ts">
import { ref, watch } from 'vue'
import { formatDistance } from '../../format'
import type { NearbyGroup } from '../../location/shared'

/** The results of an area module, with the state of its search. */
const { groups, status, problems, label, isInPart } = defineProps<{
  groups: NearbyGroup[]
  status: string
  problems: string[]
  /** Names the search for screen readers. */
  label: string
  /** Inside a part of a module, whose own heading is an h4. */
  isInPart?: boolean
}>()
const emit = defineEmits<{ retry: [] }>()

const SHOWN = 5
/** Titles of the groups shown in full. */
const expanded = ref<string[]>([])

const visible = ({ title, items }: NearbyGroup) =>
  expanded.value.includes(title) ? items : items.slice(0, SHOWN)

const formatRadius = (km: number) => (km < 1 ? formatDistance(km) : `${km} km`)

function toggle(title: string): void {
  expanded.value = expanded.value.includes(title)
    ? expanded.value.filter((item) => item !== title)
    : [...expanded.value, title]
}

watch(
  () => groups,
  () => {
    expanded.value = []
  },
)
</script>

<template>
  <output class="note" :class="{ error: problems.length }" :aria-label="label">{{
    problems.join(' ') || status
  }}</output>
  <div v-if="problems.length" class="actions">
    <button type="button" class="button" @click="emit('retry')">Try again</button>
  </div>
  <div v-if="groups.length" class="groups">
    <div v-for="group in groups" :key="group.title">
      <component :is="isInPart ? 'h5' : 'h4'" class="title">{{ group.title }}</component>
      <ul v-if="group.items.length">
        <li v-for="item in visible(group)" :key="item.placeId">
          <div>
            <a v-if="item.url" :href="item.url" target="_blank" rel="noopener noreferrer">
              {{ item.name }}<span class="sr-only"> on Google Maps in a new tab</span>
            </a>
            <template v-else>{{ item.name }}</template>
            <div v-if="item.about" class="about">{{ item.about }}</div>
            <span v-if="item.isOldSurvey" class="badge">Old survey</span>
          </div>
          <span class="distance">{{ formatDistance(item.distanceKm) }}</span>
        </li>
      </ul>
      <button
        v-if="group.items.length > SHOWN"
        type="button"
        class="link muted"
        :aria-expanded="expanded.includes(group.title)"
        @click="toggle(group.title)"
      >
        {{
          expanded.includes(group.title) ? 'Show fewer' : `Show ${group.items.length - SHOWN} more`
        }}
        <span class="sr-only">{{ group.title }}</span>
      </button>
      <p v-if="!group.items.length" class="muted">
        None found within {{ formatRadius(group.radiusKm) }}.
      </p>
      <!-- Google requires this credit, in this form, wherever its results show without a map. -->
      <p v-if="group.isFromGoogle" class="credit" translate="no">Google Maps</p>
    </div>
  </div>
</template>

<style scoped>
.groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 16px 28px;
  margin: 10px 0 6px;
}
.title {
  margin: 0 0 4px;
  color: var(--soft);
  font-size: 14px;
  font-weight: 500;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 14px;
}
li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 5px 0;
  border-top: 1px solid var(--line);
}
.about {
  color: var(--soft);
  font-size: 13px;
}
.distance {
  flex: none;
  font-variant-numeric: tabular-nums;
}
</style>
