<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import AreaNote from './AreaNote.vue'
import BlueDropScore from './BlueDropScore.vue'
import { useAreaSearch } from './areaSearch'
import { errorText } from '../../format'
import type { Place } from '../../location/shared'
import {
  findSuburb,
  findWaterAlerts,
  loadWaterList,
  typicalCount,
  type Suburb,
  type WaterAlert,
} from '../../location/water'

const props = defineProps<{ place: Place | null }>()
const notes = defineModel<string>('notes', { required: true })

interface Found {
  /** Null outside Cape Town, the only city with a feed. */
  suburb?: Suburb | null
  /** Suburbs with alerts typically had this many. */
  typical?: number
  checkedOn?: string
  alerts?: WaterAlert[]
  problem?: string
}

/** The history still shows when the current alerts fail. */
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  let found: Found = {}
  try {
    const list = await loadWaterList()
    const suburb = findSuburb(list, place)
    if (!suburb) return { suburb: null }
    found = { suburb, typical: typicalCount(list), checkedOn: list.checkedOn }
    return { ...found, alerts: await findWaterAlerts(place, suburb.name, signal) }
  } catch (error) {
    return { ...found, problem: errorText(error) }
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for water alerts…',
  search,
)

const timeZone = 'Africa/Johannesburg'
const formatTime = (time: string) =>
  new Date(time).toLocaleString('en-ZA', { timeZone, dateStyle: 'medium', timeStyle: 'short' })
const formatPeriod = ({ start, expectedEnd }: WaterAlert) =>
  expectedEnd
    ? `${formatTime(start)} to ${formatTime(expectedEnd)}`
    : `from ${formatTime(start)}, no end time given`
const formatDay = (time = '') =>
  new Date(time).toLocaleDateString('en-ZA', { timeZone, dateStyle: 'medium' })
</script>

<template>
  <AreaModule
    title="Water"
    description="How well the municipality manages the water, and interruptions to the supply."
  >
    <BlueDropScore :place="place" />
    <output class="note" :class="{ error: result?.problem }" aria-label="Water search">{{
      result?.problem ?? status
    }}</output>
    <div v-if="result?.problem" class="actions">
      <button type="button" class="button" @click="load">Try again</button>
    </div>
    <p v-if="result?.suburb === null" class="finding">
      There is no outage data for this location. Only Cape Town's suburbs have it. Ask the agent and
      the neighbours how often the water is off.
    </p>
    <template v-if="result?.suburb">
      <p class="finding">
        {{ result.suburb.name }}: {{ result.suburb.alerts || 'no' }} unplanned water
        {{ result.suburb.alerts === 1 ? 'alert' : 'alerts' }} in the 12 months to
        {{ formatDay(result.checkedOn) }}. Suburbs with any alerts typically had
        {{ result.typical }}.
      </p>
      <template v-if="result.alerts">
        <p v-if="!result.alerts.length">No current or planned water alerts here.</p>
        <template v-else>
          <p>Current and planned water alerts:</p>
          <ul>
            <li v-for="alert in result.alerts" :key="alert.id">
              {{ [alert.title, alert.location].filter(Boolean).join(', ') }}
              <span class="muted">
                ({{ alert.isPlanned ? 'planned' : 'unplanned' }}, {{ formatPeriod(alert) }},
                {{ alert.coversPlace ? 'may affect this address' : 'elsewhere in the suburb' }})
              </span>
            </li>
          </ul>
        </template>
      </template>
      <p class="warning">
        Most alerts are burst pipes, and not every one cuts off the water. They cover the whole
        suburb, so large suburbs have more. End times are the City's estimates. Source:
        <a
          href="https://github.com/cityofcapetown/service-alerts-connector"
          target="_blank"
          rel="noopener noreferrer"
          >City of Cape Town service alerts<span class="sr-only"> in a new tab</span></a
        >.
      </p>
    </template>
    <AreaNote
      v-model="notes"
      label="What you know about water there"
      placeholder="How often it is off, low pressure, restrictions, tanks or a borehole"
    />
  </AreaModule>
</template>

<style scoped>
.warning {
  margin-top: 6px;
}
</style>
