<script setup lang="ts">
import { errorText, formatInput } from '../../../format'
import type { Place } from '../../../location/shared'
import { findVacantLand, type VacantLand } from '../../../location/supply'
import { useAreaSearch } from '../areaSearch'

/** Has its own search, because the cities' servers can take several seconds. */
const props = defineProps<{ place: Place | null }>()

interface Found {
  /** Null where no public source is known. */
  land?: VacantLand | null
  problem?: string
}
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  try {
    return { land: await findVacantLand(place, signal) }
  } catch (error) {
    return { problem: errorText(error) }
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for vacant land…',
  search,
)
const formatArea = (hectares: number) =>
  hectares < 1 ? 'under 1 hectare' : `about ${formatInput(Math.round(hectares))} ha`
</script>

<template>
  <output class="note" :class="{ error: result?.problem }" aria-label="Vacant land search">{{
    result?.problem ?? status
  }}</output>
  <div v-if="result?.problem" class="actions">
    <button type="button" class="button" @click="load">Try again</button>
  </div>
  <template v-if="result?.land">
    <p class="finding">
      {{ result.land.groups.length ? 'Vacant land' : 'No vacant land is listed' }} within
      {{ result.land.radiusKm }} km{{ result.land.groups.length ? ':' : '.' }}
    </p>
    <ul v-if="result.land.groups.length">
      <li v-for="{ use, count, hectares } in result.land.groups" :key="use">
        {{ use }}: {{ formatInput(count) }}, {{ formatArea(hectares) }}
      </li>
    </ul>
    <p class="note">
      {{ result.land.caveat }} Source:
      <a :href="result.land.source.url" target="_blank" rel="noopener noreferrer"
        >{{ result.land.source.name }}<span class="sr-only"> in a new tab</span></a
      >.
    </p>
  </template>
  <p v-else-if="result?.land === null" class="finding">
    The app has no city list of vacant land for this location. Look for open land in the satellite
    view.
  </p>
</template>

<style scoped>
.finding {
  margin-top: 8px;
}
</style>
