<script setup lang="ts">
import { useAreaSearch } from './areaSearch'
import { errorText } from '../../format'
import type { Place } from '../../location/shared'
import { findBlueDrop, type BlueDrop } from '../../location/water'

const props = defineProps<{ place: Place | null }>()

interface Found {
  blueDrop?: BlueDrop | null
  problem?: string
}

async function search(place: Place, signal: AbortSignal): Promise<Found> {
  try {
    return { blueDrop: await findBlueDrop(place, signal) }
  } catch (error) {
    return { problem: errorText(error) }
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for the Blue Drop score…',
  search,
)
const nameOf = ({ authority }: BlueDrop) =>
  authority.startsWith('City of') ? authority : `${authority} Municipality`
</script>

<template>
  <output class="note" :class="{ error: result?.problem }" aria-label="Blue Drop search">{{
    result?.problem ?? status
  }}</output>
  <div v-if="result?.problem" class="actions">
    <button type="button" class="button" @click="load">Try again</button>
  </div>
  <template v-if="result?.blueDrop">
    <p class="finding">
      {{ nameOf(result.blueDrop) }} scored {{ result.blueDrop.score }}% ({{
        result.blueDrop.scoreLabel
      }}) in the 2023 Blue Drop report, with a {{ result.blueDrop.riskLabel }} risk rating.
      <template v-if="result.blueDrop.otherScore">
        Another page of the report says {{ result.blueDrop.otherScore }}%.
      </template>
    </p>
    <p class="muted">
      The score is for how the drinking water is managed, not how often it is off. It covers all the
      places that this municipality supplies, and single towns can differ a lot. Source:
      <a
        href="https://ws.dws.gov.za/IRIS/releases/BDN_2023_Report.pdf"
        target="_blank"
        rel="noopener noreferrer"
        >Department of Water and Sanitation (PDF, 18 MB)<span class="sr-only">
          in a new tab</span
        ></a
      >.
    </p>
  </template>
</template>
