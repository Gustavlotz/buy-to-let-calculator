<script setup lang="ts">
import { errorText, formatDay, formatInput } from '../../../format'
import { describeProblem, type NearbyGroup, type Place } from '../../../location/shared'
import { findLettingAgents, findLettingSpeed, type LettingSpeed } from '../../../location/supply'
import NearbyGroups from '../NearbyGroups.vue'
import { useAreaSearch } from '../areaSearch'

const props = defineProps<{ place: Place | null }>()
const apiKey = useRuntimeConfig().public.googlePlacesKey

interface Found {
  /** Null where there are no figures, undefined after a failure. */
  speed?: LettingSpeed | null
  groups: NearbyGroup[]
  problems: string[]
}

/** Each source can fail by itself. */
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  const [speed, agents] = await Promise.allSettled([
    findLettingSpeed(place, signal),
    findLettingAgents(apiKey, place, signal),
  ])
  return {
    speed: speed.status === 'fulfilled' ? speed.value : undefined,
    groups: agents.status === 'fulfilled' ? [agents.value] : [],
    problems: [
      ...(speed.status === 'rejected' ? [errorText(speed.reason)] : []),
      ...(agents.status === 'rejected' ? [describeProblem(agents.reason)] : []),
    ],
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for letting times and agents…',
  search,
)
const days = (count: number) => `${formatInput(count)} ${count === 1 ? 'day' : 'days'}`
</script>

<template>
  <template v-if="result?.speed">
    <p v-if="result.speed.daysToLet !== null" class="finding">
      Homes in {{ result.speed.area }} take about {{ days(result.speed.daysToLet) }} to let.
    </p>
    <p>
      Listings in {{ result.speed.area }} now: {{ formatInput(result.speed.listings) }}, typically
      advertised for {{ days(result.speed.daysAdvertised) }} so far.
    </p>
    <p class="warning">
      <template v-if="result.speed.isTown">
        There are no figures for the suburb, so these are for the whole town.
      </template>
      For homes of every size and rent. A home counts as let when its advert disappears, so some
      were only withdrawn. Updated on {{ formatDay(result.speed.updatedOn) }}. Source:
      <a :href="result.speed.url" target="_blank" rel="noopener noreferrer"
        >FindHomes<span class="sr-only"> in a new tab</span></a
      >
      (listing data under
      <a
        href="https://creativecommons.org/licenses/by/4.0/"
        target="_blank"
        rel="noopener noreferrer"
        >CC BY 4.0<span class="sr-only"> in a new tab</span></a
      >).
    </p>
  </template>
  <p v-else-if="result?.speed === null" class="finding">
    FindHomes has no figures for this location. It covers only the Western Cape. Ask a letting
    agent.
  </p>
  <NearbyGroups
    is-in-part
    label="Letting search"
    :groups="result?.groups ?? []"
    :status="status"
    :problems="result?.problems ?? []"
    @retry="load"
  />
  <p v-if="result?.groups.length" class="note">
    Google lists all estate agents together, so check that they also let. Ask how long a home like
    this one takes to find a tenant.
  </p>
</template>
