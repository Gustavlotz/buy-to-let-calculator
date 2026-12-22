<script setup lang="ts">
import { onScopeDispose, ref, watch } from 'vue'
import PlaceSearch from './PlaceSearch.vue'
import { describeProblem, getPlace, mapsUrl, type Place } from '../location/googlePlaces'

/** The Google place ID, or '' when no location is chosen. */
const placeId = defineModel<string>({ required: true })
/** The details of that place, for the area modules. Null until Google has answered. */
const place = defineModel<Place | null>('place', { required: true })

const apiKey = useRuntimeConfig().public.googlePlacesKey
const status = ref('')
const problem = ref('')

let pickedWith: string | undefined
let running: AbortController | undefined
onScopeDispose(() => running?.abort())

async function load(token?: string): Promise<void> {
  running?.abort()
  running = new AbortController()
  const { signal } = running
  status.value = ''
  problem.value = ''
  place.value = null
  if (!placeId.value || !apiKey) return
  status.value = 'Loading the location…'
  try {
    const found = await getPlace(apiKey, placeId.value, token, signal)
    if (signal.aborted) return
    place.value = found
    status.value = ''
  } catch (error) {
    if (signal.aborted) return
    status.value = ''
    problem.value = describeProblem(error)
  }
}
function pick(picked: string, sessionToken: string): void {
  pickedWith = sessionToken
  placeId.value = picked
}

watch(
  placeId,
  () => {
    void load(pickedWith)
    pickedWith = undefined
  },
  { immediate: true },
)
</script>

<template>
  <section class="card stack">
    <h2>Location</h2>
    <p v-if="!apiKey" class="muted">
      To look up places, put NUXT_PUBLIC_GOOGLE_PLACES_KEY in .env and restart the app. The README
      has the steps.
    </p>
    <template v-else>
      <div v-if="placeId" class="stack">
        <div v-if="place">
          <p>{{ place.address }}</p>
          <p class="muted">
            {{ place.latitude.toFixed(5) }}, {{ place.longitude.toFixed(5) }} ·
            <a :href="mapsUrl(place)" target="_blank" rel="noopener noreferrer">
              Open map<span class="sr-only"> in a new tab</span>
            </a>
          </p>
        </div>
        <div class="actions">
          <button v-if="problem" type="button" class="button" @click="load()">Try again</button>
          <button type="button" class="button" @click="placeId = ''">Change location</button>
        </div>
      </div>
      <PlaceSearch v-else label="Find the address" @pick="pick" />
      <output class="note" :class="{ error: problem }" aria-label="Location lookup">{{
        problem || status
      }}</output>
      <!-- Google requires this credit, in this form, wherever its results show without a map. -->
      <p v-if="place" class="credit" translate="no">Google Maps</p>
    </template>
  </section>
</template>
