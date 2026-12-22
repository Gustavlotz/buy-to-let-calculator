<script setup lang="ts">
import { computed, ref, shallowRef, useId } from 'vue'
import AreaModule from './AreaModule.vue'
import AreaNote from './AreaNote.vue'
import CrimeTrends from './CrimeTrends.vue'
import NearbyGroups from './NearbyGroups.vue'
import { useAreaSearch } from './areaSearch'
import { errorText } from '../../format'
import { describeProblem, type NearbyGroup, type Place } from '../../location/shared'
import {
  findPoliceStations,
  findStationFor,
  findWatchAreas,
  loadCrime,
  loadPoliceAreas,
  nearestStations,
  type CrimeList,
  type WatchArea,
} from '../../location/safety'

const props = defineProps<{ place: Place | null }>()
const notes = defineModel<string>('notes', { required: true })
/** The police station the owner chose, by its name in the crime figures. */
const stationName = defineModel<string>('station', { required: true })

const id = useId()
const apiKey = useRuntimeConfig().public.googlePlacesKey

interface Found {
  groups: NearbyGroup[]
  problems: string[]
  /** Null where there is no map of them. */
  watches: WatchArea[] | null
  /** The station whose area has the place in it. */
  suggested?: string
}

/** Each source can fail by itself. */
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  const [police, watches, areas] = await Promise.allSettled([
    findPoliceStations(apiKey, place, signal),
    findWatchAreas(place, signal),
    loadPoliceAreas(),
  ])
  return {
    groups: police.status === 'fulfilled' ? [police.value] : [],
    problems: [
      ...(police.status === 'rejected' ? [describeProblem(police.reason)] : []),
      ...[watches, areas].flatMap((source) =>
        source.status === 'rejected' ? [`${errorText(source.reason)}.`.replace('..', '.')] : [],
      ),
    ],
    watches: watches.status === 'fulfilled' ? watches.value : null,
    suggested: areas.status === 'fulfilled' ? findStationFor(areas.value, place) : undefined,
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for police stations and neighbourhood watches…',
  search,
)
const describeWatch = ({ name, isVerified, year }: WatchArea) =>
  `${name} (${[isVerified ? 'verified' : 'not verified', year].filter(Boolean).join(', ')})`

// Apart from the search, because the figures need no location.
const crime = shallowRef<CrimeList>()
const crimeProblem = ref('')
async function loadFigures(): Promise<void> {
  crimeProblem.value = ''
  try {
    crime.value = await loadCrime()
  } catch (error) {
    crimeProblem.value = errorText(error)
  }
}
void loadFigures()

const stations = computed(() => crime.value?.stations ?? [])
const nearest = computed(() => (props.place ? nearestStations(stations.value, props.place) : []))
const station = computed(() => stations.value.find(({ name }) => name === stationName.value))
/** Only a station with figures, because only those can be chosen. */
const suggested = computed(() =>
  stations.value.some(({ name }) => name === result.value?.suggested)
    ? result.value?.suggested
    : undefined,
)
</script>

<template>
  <AreaModule title="Safety" description="Police stations nearby and the crime reported to them.">
    <NearbyGroups
      label="Police station search"
      :groups="result?.groups ?? []"
      :status="status"
      :problems="result?.problems ?? []"
      @retry="load"
    />
    <p v-if="result?.watches" class="note">
      <template v-if="result.watches.length">
        Neighbourhood watch areas here: {{ result.watches.map(describeWatch).join('; ') }}.
      </template>
      <template v-else>No neighbourhood watch area on the map covers this address.</template>
      Source: Western Cape Government. Most of its map dates from 2019 to 2023, so check that a
      watch is still active.
    </p>
    <output class="note" :class="{ error: crimeProblem }" aria-label="Crime figures">{{
      crimeProblem || (crime ? '' : 'Loading the crime figures…')
    }}</output>
    <div v-if="crimeProblem" class="actions">
      <button type="button" class="button" @click="loadFigures">Try again</button>
    </div>
    <template v-if="crime">
      <div class="field">
        <label :for="id">Police station responsible for this address</label>
        <div class="control">
          <select :id="id" v-model="stationName">
            <option value="">Not chosen</option>
            <option v-if="stationName && !station" :value="stationName">
              {{ stationName }} (no figures)
            </option>
            <optgroup v-if="nearest.length" label="Nearest">
              <option v-for="{ name } in nearest" :key="name" :value="name">{{ name }}</option>
            </optgroup>
            <optgroup label="All stations">
              <option v-for="{ name, district } in stations" :key="name" :value="name">
                {{ name }}, {{ district }}
              </option>
            </optgroup>
          </select>
        </div>
        <p v-if="suggested" class="note">
          The 2022 map of police areas puts this address under {{ suggested
          }}<template v-if="stationName && suggested !== stationName"
            >, not {{ stationName }}</template
          >. Near a border, ask the station.
          <button
            v-if="suggested !== stationName"
            type="button"
            class="link"
            @click="stationName = suggested"
          >
            Use {{ suggested }}
          </button>
        </p>
        <p v-else class="note">
          The nearest station is not always the responsible one. Ask the agent or the station.
        </p>
      </div>
      <template v-if="station">
        <CrimeTrends :list="crime" :station="station" />
        <p class="warning">
          Cases reported to the police from April to March, for the station's whole area, not this
          street. Rates are for every 1&nbsp;000 residents in the 2022 census, so they look high
          where many people work or shop. Lockdown lowered many figures in 2020/21. The latest year
          may be a sum of monthly figures, which the police can still revise. A new station takes
          over part of its neighbours' areas, so their figures can fall for that reason alone.
          Source: South African Police Service and Statistics South Africa, prepared by
          <a href="https://github.com/gab-wyk/za-stats" target="_blank" rel="noopener noreferrer"
            >za-stats<span class="sr-only"> in a new tab</span></a
          >
          and
          <a href="https://github.com/afrith/crime-stats" target="_blank" rel="noopener noreferrer"
            >Adrian Frith<span class="sr-only"> in a new tab</span></a
          >.
        </p>
      </template>
    </template>
    <AreaNote
      v-model="notes"
      label="What you know about safety there"
      placeholder="Community policing forum (CPF), neighbourhood watch, armed response, recent incidents"
    />
  </AreaModule>
</template>

<style scoped>
.field {
  margin: 8px 0;
}
.warning {
  margin-top: 6px;
}
</style>
