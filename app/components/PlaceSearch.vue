<script setup lang="ts">
import { onScopeDispose, ref, useId } from 'vue'
import { describeProblem, suggestPlaces, type PlaceSuggestion } from '../location/googlePlaces'

/** A search field for South African places. */
defineProps<{ label: string }>()
/** Send the session token on to `getPlace`, so that Google bills the search and it as one. */
const emit = defineEmits<{ pick: [placeId: string, sessionToken: string] }>()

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

async function suggest(input: string, signal: AbortSignal): Promise<void> {
  try {
    const found = await suggestPlaces(apiKey, input, sessionToken, signal)
    if (signal.aborted) return
    suggestions.value = found
    status.value = found.length ? '' : 'No places found.'
  } catch (error) {
    if (signal.aborted) return
    suggestions.value = []
    problem.value = describeProblem(error)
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
function pick(placeId: string): void {
  restart()
  emit('pick', placeId, sessionToken)
  sessionToken = crypto.randomUUID()
  search.value = ''
  suggestions.value = []
}
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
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
        <button type="button" @click="pick(suggestion.placeId)">
          {{ suggestion.title }}
          <span class="muted">{{ suggestion.detail }}</span>
        </button>
      </li>
    </ul>
    <output class="note" :class="{ error: problem }" :aria-label="`${label}: search`">{{
      problem || status
    }}</output>
    <!-- Google requires this credit, in this form, wherever its results show without a map. -->
    <p v-if="suggestions.length" class="credit" translate="no">Google Maps</p>
  </div>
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
</style>
