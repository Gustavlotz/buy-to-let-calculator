<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue'
import AreaModule from './AreaModule.vue'
import { errorText, formatDistance } from '../../format'
import { describeProblem, type Place } from '../../location/googlePlaces'
import { findSchools, findUniversities, type SchoolGroup } from '../../location/schools'

const props = defineProps<{ place: Place | null }>()

const SHOWN = 5
const apiKey = useRuntimeConfig().public.googlePlacesKey
const listed = ref<SchoolGroup[]>([])
const listDate = ref('')
const universities = ref<SchoolGroup>()
const groups = computed(() =>
  universities.value ? [...listed.value, universities.value] : listed.value,
)
/** Titles of the groups shown in full. */
const expanded = ref<string[]>([])
const status = ref('')
const problems = ref<string[]>([])
let running: AbortController | undefined

const visible = ({ title, schools }: SchoolGroup) =>
  expanded.value.includes(title) ? schools : schools.slice(0, SHOWN)

function toggle(title: string): void {
  expanded.value = expanded.value.includes(title)
    ? expanded.value.filter((item) => item !== title)
    : [...expanded.value, title]
}

async function load(): Promise<void> {
  running?.abort()
  listed.value = []
  universities.value = undefined
  expanded.value = []
  status.value = ''
  problems.value = []
  const { place } = props
  if (!place) return
  running = new AbortController()
  const { signal } = running
  status.value = 'Looking for schools…'
  // Separate sources, so one can fail and still leave the other's results.
  const [fromList, fromGoogle] = await Promise.allSettled([
    findSchools(place),
    findUniversities(apiKey, place, signal),
  ])
  if (signal.aborted) return
  status.value = ''
  if (fromList.status === 'fulfilled') {
    listed.value = fromList.value.groups
    listDate.value = fromList.value.listDate
  } else problems.value.push(errorText(fromList.reason))
  if (fromGoogle.status === 'fulfilled') universities.value = fromGoogle.value
  else problems.value.push(describeProblem(fromGoogle.reason))
}

const formattedDate = computed(() =>
  listDate.value
    ? new Date(listDate.value).toLocaleDateString('en-ZA', { dateStyle: 'long', timeZone: 'UTC' })
    : 'an unknown date',
)

watch(() => props.place, load, { immediate: true })
onScopeDispose(() => running?.abort())
</script>

<template>
  <AreaModule
    title="Schools"
    description="Schools and universities nearby, with distances in a straight line."
  >
    <output class="note" :class="{ error: problems.length }" aria-label="School search">{{
      problems.join(' ') || status
    }}</output>
    <div v-if="problems.length" class="actions">
      <button type="button" class="button" @click="load">Try again</button>
    </div>
    <template v-if="groups.length">
      <div class="groups">
        <div v-for="group in groups" :key="group.title">
          <h4>{{ group.title }}</h4>
          <ul v-if="group.schools.length">
            <li v-for="school in visible(group)" :key="school.placeId">
              <div>
                <a :href="school.url" target="_blank" rel="noopener noreferrer">
                  {{ school.name }}<span class="sr-only"> on Google Maps in a new tab</span>
                </a>
                <div v-if="school.about" class="about">{{ school.about }}</div>
              </div>
              <span class="distance">{{ formatDistance(school.distanceKm) }}</span>
            </li>
          </ul>
          <button
            v-if="group.schools.length > SHOWN"
            type="button"
            class="link muted"
            :aria-expanded="expanded.includes(group.title)"
            @click="toggle(group.title)"
          >
            {{
              expanded.includes(group.title)
                ? 'Show fewer'
                : `Show ${group.schools.length - SHOWN} more`
            }}
            <span class="sr-only">{{ group.title }}</span>
          </button>
          <p v-if="!group.schools.length" class="muted">
            None found within {{ group.radiusKm }} km.
          </p>
          <!-- Google requires this credit, in this form, wherever its results show without a map. -->
          <p v-if="group === universities" class="credit" translate="no">Google Maps</p>
        </div>
      </div>
      <p v-if="listed.length" class="warning">
        Schools are from the Department of Basic Education's list of {{ formattedDate }}. It does
        not show how good a school is or which addresses it admits, and some locations and fee
        details in it are wrong. Check quality, fees and admission areas with the schools.
      </p>
    </template>
  </AreaModule>
</template>

<style scoped>
.groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 16px 28px;
  margin: 10px 0 6px;
}
h4 {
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
.warning {
  margin-top: 6px;
}
</style>
