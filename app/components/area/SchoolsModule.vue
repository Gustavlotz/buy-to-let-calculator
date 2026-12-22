<script setup lang="ts">
import { computed } from 'vue'
import AreaModule from './AreaModule.vue'
import AreaNote from './AreaNote.vue'
import NearbyGroups from './NearbyGroups.vue'
import { useAreaSearch } from './areaSearch'
import { errorText } from '../../format'
import { describeProblem, type Place } from '../../location/googlePlaces'
import type { NearbyGroup } from '../../location/nearbyGroup'
import { findSchools, findUniversities } from '../../location/schools'

const props = defineProps<{ place: Place | null }>()
const notes = defineModel<string>('notes', { required: true })

const apiKey = useRuntimeConfig().public.googlePlacesKey

interface Search {
  groups: NearbyGroup[]
  problems: string[]
  /** Absent when the official list is not available. */
  listDate?: string
}

async function search(place: Place, signal: AbortSignal): Promise<Search> {
  // Separate sources, so one can fail and still leave the other's results.
  const [fromList, fromGoogle] = await Promise.allSettled([
    findSchools(place),
    findUniversities(apiKey, place, signal),
  ])
  const found: Search = { groups: [], problems: [] }
  if (fromList.status === 'fulfilled') {
    found.groups.push(...fromList.value.groups)
    found.listDate = fromList.value.listDate
  } else found.problems.push(errorText(fromList.reason))
  if (fromGoogle.status === 'fulfilled') found.groups.push(fromGoogle.value)
  else found.problems.push(describeProblem(fromGoogle.reason))
  return found
}

const { result, status, load } = useAreaSearch(() => props.place, 'Looking for schools…', search)

const formattedDate = computed(() =>
  result.value?.listDate
    ? new Date(result.value.listDate).toLocaleDateString('en-ZA', {
        dateStyle: 'long',
        timeZone: 'UTC',
      })
    : 'an unknown date',
)
</script>

<template>
  <AreaModule
    title="Schools"
    description="Schools and universities nearby, with distances in a straight line."
  >
    <NearbyGroups
      label="School search"
      :groups="result?.groups ?? []"
      :status="status"
      :problems="result?.problems ?? []"
      @retry="load"
    />
    <p v-if="result?.listDate !== undefined" class="warning">
      Schools are from the Department of Basic Education's list of {{ formattedDate }}. It does not
      show how good a school is or which addresses it admits, and some locations and fee details in
      it are wrong. Check quality, fees and admission areas with the schools.
    </p>
    <AreaNote
      v-model="notes"
      label="What you checked with the schools"
      placeholder="Quality, fees, admission area, whether there is space"
    />
  </AreaModule>
</template>

<style scoped>
.warning {
  margin-top: 6px;
}
</style>
