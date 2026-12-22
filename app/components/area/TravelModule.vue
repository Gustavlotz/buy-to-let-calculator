<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import AreaModule from './AreaModule.vue'
import { useAreaSearch } from './areaSearch'
import PlaceSearch from '../PlaceSearch.vue'
import { formatMinutes } from '../../format'
import { describeProblem, type Place } from '../../location/googlePlaces'
import {
  directionsUrl,
  findTravelTime,
  nextTuesdayMorning,
  type TravelMode,
  type TravelTime,
} from '../../location/travelTimes'
import { MAX_DESTINATIONS } from '../../model/document'
import { addDestination, doc, removeDestination } from '../../model/store'

const props = defineProps<{ place: Place | null }>()

const apiKey = useRuntimeConfig().public.googlePlacesKey
const id = useId()
const name = ref('')
const nameField = useTemplateRef<HTMLInputElement>('nameField')
const destinations = computed(() => doc.value.destinations)

interface Search {
  departure: Date
  /** By destination and mode. Those that failed are left out. */
  times: Map<string, TravelTime | null>
  problems: string[]
}
const MODES: TravelMode[] = ['DRIVE', 'TRANSIT']
const timeKey = (placeId: string, mode: TravelMode) => `${mode} ${placeId}`

async function search(place: Place, signal: AbortSignal): Promise<Search> {
  const departure = nextTuesdayMorning()
  const times: Search['times'] = new Map()
  const problems = new Set<string>()
  const wanted = destinations.value.flatMap(({ placeId }) =>
    MODES.map((mode) => ({ placeId, mode })),
  )
  await Promise.all(
    wanted.map(async ({ placeId, mode }) => {
      try {
        const time = await findTravelTime(apiKey, place.placeId, placeId, mode, departure, signal)
        times.set(timeKey(placeId, mode), time)
      } catch (error) {
        problems.add(describeProblem(error, 'Google Routes'))
      }
    }),
  )
  return { departure, times, problems: [...problems] }
}

const { result, status, load } = useAreaSearch(
  () => (destinations.value.length ? props.place : null),
  'Looking for travel times…',
  search,
  () => destinations.value.map(({ placeId }) => placeId).join(' '),
)

const problems = computed(() => result.value?.problems ?? [])
const departs = computed(() =>
  result.value?.departure.toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Africa/Johannesburg',
  }),
)

function describe(placeId: string, mode: TravelMode): string {
  const time = result.value?.times.get(timeKey(placeId, mode))
  if (time === undefined) return 'Unknown'
  if (time === null) return 'No route known'
  return time.isWalk ? `${formatMinutes(time.minutes)}, all on foot` : formatMinutes(time.minutes)
}
/** The button that was pressed is gone, so keyboard users need a new place to continue from. */
async function focusName(): Promise<void> {
  await nextTick()
  nameField.value?.focus()
}
async function add(placeId: string): Promise<void> {
  addDestination({ placeId, name: name.value.trim() })
  name.value = ''
  await focusName()
}
async function remove(placeId: string): Promise<void> {
  removeDestination(placeId)
  await focusName()
}
</script>

<template>
  <AreaModule
    title="Travel times"
    description="How long it takes to reach the places that matter to a tenant, such as a city centre or a campus. The places are shared by all your properties."
  >
    <ul v-if="destinations.length" class="destinations">
      <li v-for="destination in destinations" :key="destination.placeId">
        <div class="head">
          <strong>{{ destination.name }}</strong>
          <button type="button" class="link muted" @click="remove(destination.placeId)">
            Remove<span class="sr-only"> {{ destination.name }}</span>
          </button>
        </div>
        <template v-if="place && result">
          <dl>
            <div>
              <dt>Driving</dt>
              <dd>{{ describe(destination.placeId, 'DRIVE') }}</dd>
            </div>
            <div>
              <dt>Public transport</dt>
              <dd>{{ describe(destination.placeId, 'TRANSIT') }}</dd>
            </div>
          </dl>
          <a :href="directionsUrl(place, destination)" target="_blank" rel="noopener noreferrer">
            See the route<span class="sr-only">
              to {{ destination.name }} on Google Maps in a new tab</span
            >
          </a>
        </template>
      </li>
    </ul>
    <output class="note" :class="{ error: problems.length }" aria-label="Travel time search">{{
      problems.join(' ') || status
    }}</output>
    <div v-if="problems.length" class="actions">
      <button type="button" class="button" @click="load">Try again</button>
    </div>
    <template v-if="result">
      <!-- Google requires this credit, in this form, wherever its results show without a map. -->
      <p class="credit" translate="no">Google Maps</p>
      <p class="warning">
        Leaving at 07:30 on Tuesday {{ departs }}. School holidays are quieter. Google does not know
        minibus taxis, and may not know the trains, so public transport can be better than shown.
      </p>
    </template>
    <template v-if="apiKey && destinations.length < MAX_DESTINATIONS">
      <div class="field">
        <label :for="id">Name a place to add</label>
        <div class="control">
          <input
            :id="id"
            ref="nameField"
            v-model="name"
            type="text"
            autocomplete="off"
            placeholder="Work"
          />
        </div>
      </div>
      <PlaceSearch v-if="name.trim()" :label="`Find ${name.trim()}`" @pick="add" />
    </template>
  </AreaModule>
</template>

<style scoped>
.destinations {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  font-size: 14px;
}
.destinations li {
  padding: 8px 0;
  border-top: 1px solid var(--line);
}
dl {
  margin: 4px 0;
}
dl div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
dt {
  color: var(--soft);
}
dd {
  font-variant-numeric: tabular-nums;
}
.field {
  margin-top: 8px;
}
</style>
