<script setup lang="ts">
import { nextTick, onScopeDispose, ref, useId, useTemplateRef, watch } from 'vue'
import { describeProblem, suggestPlaces, type PlaceSuggestion } from '../location/shared'

/** A search field for South African places. */
const { label, text = '' } = defineProps<{
  label: string
  /** The chosen place, which stays in the field until another is picked. */
  text?: string
}>()
/**
 * Send the session token on to `getPlace`, so that Google bills the search and it as one. `typed`
 * is the user's own text, which may be saved, unlike Google's name for the place.
 */
const emit = defineEmits<{ pick: [placeId: string, sessionToken: string, typed: string] }>()

const apiKey = useRuntimeConfig().public.googlePlacesKey
const id = useId()
const field = useTemplateRef<HTMLInputElement>('field')
const focus = () => field.value?.focus()
const search = ref(text)
const suggestions = ref<PlaceSuggestion[]>([])
/** What the suggestions are for, as the user may have typed on since. */
let suggestedFor = ''
const status = ref('')
const problem = ref('')

watch(
  () => text,
  async (current, previous) => {
    // Leaves alone what the user is typing.
    if (search.value !== previous) return
    search.value = current
    await nextTick()
    // So that typing replaces it, as when the field gets the focus.
    if (document.activeElement === field.value) field.value?.select()
  },
)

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
    suggestedFor = input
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
/** Drops a half-typed search and shows the chosen place again. */
function reset(): void {
  restart()
  search.value = text
  suggestions.value = []
}
defineExpose({ focus, reset })
/** Without this, the field could show something other than the chosen place. */
function onLeave(event: FocusEvent): void {
  const component = event.currentTarget as HTMLElement
  // The field stays the active element when only the window loses the focus.
  const isInside =
    component.contains(event.relatedTarget as Node | null) || document.activeElement === field.value
  if (text && !isInside) reset()
}
function pick(placeId: string): void {
  emit('pick', placeId, sessionToken, suggestedFor)
  sessionToken = crypto.randomUUID()
  reset()
  // The button that was pressed is gone, so keyboard users need a new place to continue from.
  focus()
}
</script>

<template>
  <div class="field" @focusout="onLeave">
    <label :for="id">{{ label }}</label>
    <div class="control">
      <input
        :id="id"
        ref="field"
        v-model="search"
        type="search"
        autocomplete="off"
        placeholder="Street, building or suburb"
        @focus="($event.target as HTMLInputElement).select()"
        @input="onSearch"
      />
    </div>
    <ul v-if="suggestions.length" class="suggestions" aria-label="Matching places">
      <li v-for="suggestion in suggestions" :key="suggestion.placeId">
        <!-- Safari does not focus a pressed button, which would look like leaving the field. -->
        <button type="button" @mousedown.prevent @click="pick(suggestion.placeId)">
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
