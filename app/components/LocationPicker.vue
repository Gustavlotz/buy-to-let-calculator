<script setup lang="ts">
import { onScopeDispose, ref, useId, watch } from 'vue'
import { errorText } from '../format'
import { getPlace, mapsUrl, suggestPlaces, type Place, type PlaceSuggestion } from '../location/googlePlaces'

/** The Google place ID, or '' when no location is chosen. */
const placeId = defineModel<string>({ required: true })
/** The details of that place, for the area modules. Null until Google has answered. */
const place = defineModel<Place | null>('place', { required: true })

const apiKey = useRuntimeConfig().public.googlePlacesKey
const id = useId()
const search = ref('')
const suggestions = ref<PlaceSuggestion[]>([])
const status = ref('')
const problem = ref('')

let sessionToken = crypto.randomUUID()
let timer: ReturnType<typeof setTimeout> | undefined
let running: AbortController | undefined

/** Cancels whatever was running, so an old answer cannot replace a newer one. */
function restart(): AbortSignal {
  clearTimeout(timer)
  running?.abort()
  running = new AbortController()
  status.value = ''
  problem.value = ''
  return running.signal
}
onScopeDispose(restart)

function describe(error: unknown): string {
  if (error instanceof TypeError) return 'Could not reach Google. Check your connection.'
  return `Google Places: ${errorText(error)}`
}
function report(error: unknown, signal: AbortSignal): void {
  if (signal.aborted) return
  status.value = ''
  problem.value = describe(error)
}

async function suggest(input: string, signal: AbortSignal): Promise<void> {
  try {
    const found = await suggestPlaces(apiKey, input, sessionToken, signal)
    if (signal.aborted) return
    suggestions.value = found
    status.value = found.length ? '' : 'No places found.'
  } catch (error) {
    suggestions.value = []
    report(error, signal)
  }
}
function onSearch(): void {
  const signal = restart()
  const input = search.value.trim()
  if (input.length < 3) {
    suggestions.value = []
    return
  }
  timer = setTimeout(() => void suggest(input, signal), 300)
}

async function load(token?: string): Promise<void> {
  const signal = restart()
  place.value = null
  if (!placeId.value || !apiKey) return
  status.value = 'Loading the location…'
  try {
    const found = await getPlace(apiKey, placeId.value, token, signal)
    if (signal.aborted) return
    place.value = found
    status.value = ''
  } catch (error) {
    report(error, signal)
  }
}

watch(
  placeId,
  () => {
    const token = search.value ? sessionToken : undefined
    sessionToken = crypto.randomUUID()
    search.value = ''
    suggestions.value = []
    void load(token)
  },
  { immediate: true },
)
</script>

<template>
  <section class="card stack">
    <h2>Location</h2>
    <p v-if="!apiKey" class="muted">
      To look up places, put NUXT_PUBLIC_GOOGLE_PLACES_KEY in .env and restart the app. The README has the steps.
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
      <div v-else class="field">
        <label :for="id">Find the address</label>
        <div class="control">
          <input
            :id="id"
            v-model="search"
            type="search"
            autocomplete="off"
            placeholder="Street, building or suburb"
            @input="onSearch"
          />
        </div>
        <ul v-if="suggestions.length" class="suggestions" aria-label="Matching places">
          <li v-for="suggestion in suggestions" :key="suggestion.placeId">
            <button type="button" @click="placeId = suggestion.placeId">
              {{ suggestion.title }}
              <span class="muted">{{ suggestion.detail }}</span>
            </button>
          </li>
        </ul>
      </div>
      <output class="note" :class="{ error: problem }" aria-label="Location lookup">{{ problem || status }}</output>
      <!-- Google requires this credit, in this form, wherever its results show without a map. -->
      <p v-if="place || suggestions.length" class="credit" translate="no">Google Maps</p>
    </template>
  </section>
</template>

<style scoped>
.suggestions {
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
.suggestions li + li {
  border-top: 1px solid var(--line);
}
.suggestions button {
  width: 100%;
  padding: 10px 12px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.suggestions button:hover {
  background: var(--gold-soft);
}
.suggestions .muted {
  display: block;
}
.credit {
  color: #5e5e5e;
  font: 400 14px Roboto, sans-serif;
  white-space: nowrap;
}
</style>
