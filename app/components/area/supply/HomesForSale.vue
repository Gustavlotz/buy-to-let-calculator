<script setup lang="ts">
import SearchStatus from '../../SearchStatus.vue'
import { errorText } from '../../../format'
import type { Place } from '../../../location/shared'
import { findSaleLink, type SaleLink } from '../../../location/supply'
import { useAreaSearch } from '../areaSearch'

const props = defineProps<{ place: Place | null }>()

interface Found {
  /** Null where FindHomes has no page. */
  link?: SaleLink | null
  problem?: string
}
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  try {
    return { link: await findSaleLink(place, signal) }
  } catch (error) {
    return { problem: errorText(error) }
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for a page of homes for sale…',
  search,
)
</script>

<template>
  <SearchStatus
    label="Homes for sale search"
    :status="status"
    :problem="result?.problem"
    @retry="load"
  />
  <p v-if="result?.link === null" class="finding">
    No FindHomes page was found for this location. It covers only the Western Cape.
  </p>
  <p v-if="result?.link">
    <a :href="result.link.url" target="_blank" rel="noopener noreferrer"
      >See what is for sale in this {{ result.link.isTown ? 'town' : 'suburb' }} on FindHomes<span
        class="sr-only"
      >
        in a new tab</span
      ></a
    >.
    <template v-if="result.link.isTown">The app found no page for the suburb.</template>
  </p>
</template>
