<script setup lang="ts">
import { errorText, formatInput } from '../../../format'
import type { NearbyGroup, Place } from '../../../location/shared'
import { findBuildingSites, findVacantLand, type VacantLand } from '../../../location/supply'
import NearbyGroups from '../NearbyGroups.vue'
import { useAreaSearch } from '../areaSearch'

const props = defineProps<{ place: Place | null }>()

interface Found {
  groups: NearbyGroup[]
  /** Null where no public source is known, undefined after a failure. */
  land?: VacantLand | null
  problems: string[]
}

/** Each source can fail by itself. */
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  const [sites, land] = await Promise.allSettled([
    findBuildingSites(place),
    findVacantLand(place, signal),
  ])
  return {
    groups: sites.status === 'fulfilled' ? sites.value : [],
    land: land.status === 'fulfilled' ? land.value : undefined,
    problems: [sites, land].flatMap((source) =>
      source.status === 'rejected' ? [errorText(source.reason)] : [],
    ),
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for building sites and vacant land…',
  search,
)
const formatArea = (hectares: number) =>
  hectares < 1 ? 'under 1 hectare' : `about ${formatInput(Math.round(hectares))} ha`
</script>

<template>
  <NearbyGroups
    is-in-part
    label="Building site search"
    :groups="result?.groups ?? []"
    :status="status"
    :problems="result?.problems ?? []"
    @retry="load"
  />
  <p v-if="result?.groups.length" class="note">
    Mappers miss many sites and can be late to remove finished ones. Only sites changed on the map
    in the last 3 years are listed. ©
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer"
      >OpenStreetMap contributors<span class="sr-only"> in a new tab</span></a
    >.
  </p>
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
.note + .finding {
  margin-top: 8px;
}
</style>
