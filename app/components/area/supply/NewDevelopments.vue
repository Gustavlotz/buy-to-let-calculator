<script setup lang="ts">
import { errorText, formatDay } from '../../../format'
import type { Place } from '../../../location/shared'
import { findDevelopments, type Developments } from '../../../location/supply'
import AreaModule from '../AreaModule.vue'
import { useAreaSearch } from '../areaSearch'
import BuildingSites from './BuildingSites.vue'
import DevelopmentList from './DevelopmentList.vue'
import SatelliteView from './SatelliteView.vue'
import VacantLand from './VacantLand.vue'

/** Two parts of the supply module, which share one search. */
const props = defineProps<{ place: Place | null }>()

interface Found {
  /** Null where no public source is known. */
  developments?: Developments | null
  problem?: string
}
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  try {
    return { developments: await findDevelopments(place, signal) }
  } catch (error) {
    return { problem: errorText(error) }
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for new developments…',
  search,
)
</script>

<template>
  <AreaModule
    is-part
    title="Planned developments"
    description="New homes nearby that are proposed or approved, with no recorded start."
  >
    <output class="note" :class="{ error: result?.problem }" aria-label="Development search">{{
      result?.problem ?? status
    }}</output>
    <div v-if="result?.problem" class="actions">
      <button type="button" class="button" @click="load">Try again</button>
    </div>
    <p v-if="result?.developments === null" class="finding">
      The app has no public data on new developments for this location. Ask the municipality's
      planning office.
    </p>
    <template v-if="result?.developments">
      <p>{{ result.developments.area }}:</p>
      <DevelopmentList :developments="result.developments.planned" />
    </template>
  </AreaModule>
  <AreaModule
    is-part
    title="Construction on the ground"
    description="New homes nearby, and vacant land where more could be built."
  >
    <template v-if="result?.developments">
      <template v-if="result.developments.building">
        <p>Being built in {{ result.developments.area }}:</p>
        <DevelopmentList :developments="result.developments.building" />
      </template>
      <p v-else class="finding">
        The city does not publish what is being built. Look around the area for building sites.
      </p>
      <template v-if="result.developments.finished">
        <p>Finished there in the last 2 years:</p>
        <DevelopmentList :developments="result.developments.finished" />
      </template>
    </template>
    <BuildingSites :place="place" />
    <VacantLand :place="place" />
    <SatelliteView :place="place" />
  </AreaModule>
  <p v-if="result?.developments" class="warning">
    About the city's data on new homes: {{ result.developments.caveat }}
    <template v-if="result.developments.updatedOn">
      The data last changed on {{ formatDay(result.developments.updatedOn) }}.
    </template>
    {{ result.developments.sources.length === 1 ? 'Source' : 'Sources' }}:
    <template v-for="({ name, url }, index) in result.developments.sources" :key="url"
      >{{ index ? ', ' : ''
      }}<a :href="url" target="_blank" rel="noopener noreferrer"
        >{{ name }}<span class="sr-only"> in a new tab</span></a
      ></template
    >.
  </p>
</template>
