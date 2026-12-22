<script setup lang="ts">
import { computed } from 'vue'
import AreaModule from './AreaModule.vue'
import AreaNote from './AreaNote.vue'
import NearbyGroups from './NearbyGroups.vue'
import { useAreaSearch } from './areaSearch'
import { errorText } from '../../format'
import { describeProblem, type Place } from '../../location/googlePlaces'
import type { NearbyGroup } from '../../location/nearbyGroup'
import { findBusStops, findTransport, type TransportResult } from '../../location/transportSearch'

const props = defineProps<{ place: Place | null }>()
const notes = defineModel<string>('notes', { required: true })

const apiKey = useRuntimeConfig().public.googlePlacesKey

interface Search {
  groups: NearbyGroup[]
  problems: string[]
  list?: TransportResult
}

async function search(place: Place, signal: AbortSignal): Promise<Search> {
  const problems: string[] = []
  const list = await findTransport(place).catch((error: unknown) => {
    problems.push(errorText(error))
    return undefined
  })
  const groups = list?.groups ?? []
  const listed = groups.find(({ title }) => title === 'Bus stops')
  if (listed?.items.length || signal.aborted) return { groups, problems, list }
  const fromGoogle = await findBusStops(apiKey, place, signal).catch((error: unknown) => {
    problems.push(describeProblem(error))
    return undefined
  })
  if (!fromGoogle) return { groups, problems, list }
  const afterTrains = groups.findIndex(({ title }) => title === 'Train stations') + 1
  return { groups: groups.toSpliced(afterTrains, listed ? 1 : 0, fromGoogle), problems, list }
}

const { result, status, load } = useAreaSearch(() => props.place, 'Looking for transport…', search)
const hasOldSurvey = computed(() =>
  result.value?.groups.some(({ items }) => items.some(({ isOldSurvey }) => isOldSurvey)),
)
</script>

<template>
  <AreaModule
    title="Transport"
    description="Train stations, bus stops, minibus taxis and motorway junctions nearby, with distances in a straight line."
  >
    <NearbyGroups
      label="Transport search"
      :groups="result?.groups ?? []"
      :status="status"
      :problems="result?.problems ?? []"
      @retry="load"
    />
    <div v-if="result?.list" class="warning">
      <p v-if="result.list.isPartial">
        Part of the transport list could not be downloaded, so some results are missing.
      </p>
      <p v-if="!result.list.hasCityRanks">
        No taxi ranks from a city's own list were found here, so ranks may be incomplete.
      </p>
      <p v-if="hasOldSurvey">
        <strong>Old survey</strong> marks places surveyed more than five years ago. They may have
        moved or closed since.
      </p>
      <p>
        Taxi routes are only known for Cape Town and Ekurhuleni. A place with no year has no known
        survey date, and a station on the map may have no trains. Check what runs, and when, with
        people who live there.
      </p>
      <p>
        Includes data from
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer"
          >© OpenStreetMap contributors<span class="sr-only"> in a new tab</span></a
        >.
      </p>
    </div>
    <AreaNote
      v-model="notes"
      label="What you know about transport here"
      placeholder="What runs, how often, first and last trips, fares, how safe it is"
    />
  </AreaModule>
</template>

<style scoped>
.warning {
  display: grid;
  gap: 6px;
  margin-top: 6px;
}
</style>
