<script setup lang="ts">
import { errorText, formatInput, formatShortRand } from '../../../format'
import type { Place } from '../../../location/shared'
import { findHomesForSale, type HomesForSale } from '../../../location/supply'
import { useAreaSearch } from '../areaSearch'

const props = defineProps<{ place: Place | null }>()

interface Found {
  /** Null where there are no figures. */
  homes?: HomesForSale | null
  problem?: string
}
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  try {
    return { homes: await findHomesForSale(place, signal) }
  } catch (error) {
    return { problem: errorText(error) }
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for homes for sale…',
  search,
)
</script>

<template>
  <output class="note" :class="{ error: result?.problem }" aria-label="Homes for sale search">{{
    result?.problem ?? status
  }}</output>
  <div v-if="result?.problem" class="actions">
    <button type="button" class="button" @click="load">Try again</button>
  </div>
  <p v-if="result?.homes === null" class="finding">
    FindHomes has no sale figures for this location. It covers only the Western Cape, and the app
    cannot find every small town there.
  </p>
  <template v-if="result?.homes">
    <div class="table-scroll">
      <table :aria-label="`Homes for sale in ${result.homes.area}`">
        <thead>
          <tr>
            <th scope="col">For sale in {{ result.homes.area }} now</th>
            <th scope="col">Listings</th>
            <th scope="col">Median</th>
            <th scope="col">Lowest</th>
            <th scope="col">Highest</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="{ name, count, prices } in result.homes.summaries" :key="name">
            <th scope="row">{{ name }}</th>
            <td>{{ formatInput(count) }}</td>
            <td>{{ prices ? formatShortRand(prices.median) : 'None' }}</td>
            <td>{{ prices ? formatShortRand(prices.lowest) : 'None' }}</td>
            <td>{{ prices ? formatShortRand(prices.highest) : 'None' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="warning">
      <template v-if="result.homes.isTown">
        No page was found for the suburb, so these are for the whole town.
      </template>
      Prices are asking prices, for every size. The first row also counts vacant land and farms. Not
      every home for sale is listed there. Source:
      <a :href="result.homes.url" target="_blank" rel="noopener noreferrer"
        >FindHomes<span class="sr-only"> in a new tab</span></a
      >.
    </p>
  </template>
</template>
