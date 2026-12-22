<script setup lang="ts">
import AreaModule from './AreaModule.vue'
import AreaNote from './AreaNote.vue'
import { useAreaSearch } from './areaSearch'
import { errorText, formatCount } from '../../format'
import type { Place } from '../../location/shared'
import { findJobs, JOBS_RADIUS_KM, type NearbyJobs } from '../../location/jobs'

const props = defineProps<{ place: Place | null }>()
const notes = defineModel<string>('notes', { required: true })

const describeCount = (jobs: number): string =>
  jobs < 100 ? 'Fewer than 100' : `About ${formatCount(jobs)}`

const search = (place: Place): Promise<{ nearby?: NearbyJobs; problem?: string }> =>
  findJobs(place).then(
    (nearby) => ({ nearby }),
    (error: unknown) => ({ problem: errorText(error) }),
  )

const { result, status, load } = useAreaSearch(() => props.place, 'Counting jobs nearby…', search)
</script>

<template>
  <AreaModule title="Jobs" description="How much work there is nearby.">
    <output class="note" :class="{ error: result?.problem }" aria-label="Job search">{{
      result?.problem ?? status
    }}</output>
    <div v-if="result?.problem" class="actions">
      <button type="button" class="button" @click="load">Try again</button>
    </div>
    <template v-if="result?.nearby">
      <p v-if="result.nearby.jobs !== null" class="finding">
        {{ describeCount(result.nearby.jobs) }} formal jobs within {{ JOBS_RADIUS_KM }} km.
      </p>
      <p v-else class="finding">There are no job figures for this location.</p>
      <p class="warning">
        Figures are for the {{ result.nearby.year }} tax year, from the
        <a href="https://spatialtaxdata.org.za" target="_blank" rel="noopener noreferrer"
          >Spatial Tax Panel<span class="sr-only"> in a new tab</span></a
        >
        of the National Treasury and the HSRC. They cover seven metros and are estimates. The count
        leaves out informal work, jobs whose location is not known and jobs across the metro's
        border, so it is likely too low.
      </p>
    </template>
    <AreaNote
      v-model="notes"
      label="What you know about jobs there"
      placeholder="Large employers, business parks, openings and closures"
    />
  </AreaModule>
</template>

<style scoped>
.warning {
  margin-top: 6px;
}
</style>
