<script setup lang="ts">
import { errorText } from '../../../format'
import type { NearbyGroup, Place } from '../../../location/shared'
import { findBuildingSites } from '../../../location/supply'
import NearbyGroups from '../NearbyGroups.vue'
import { useAreaSearch } from '../areaSearch'

const props = defineProps<{ place: Place | null }>()

interface Found {
  groups: NearbyGroup[]
  problems: string[]
}
async function search(place: Place): Promise<Found> {
  try {
    return { groups: await findBuildingSites(place), problems: [] }
  } catch (error) {
    return { groups: [], problems: [errorText(error)] }
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for building sites…',
  search,
)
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
</template>
