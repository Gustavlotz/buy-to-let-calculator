<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { errorText, formatDay } from '../../../format'
import type { Place } from '../../../location/shared'
import {
  findSatelliteViews,
  satelliteMapUrl,
  type SatelliteView,
  type SatelliteViews,
} from '../../../location/supply'
import { useAreaSearch } from '../areaSearch'

const props = defineProps<{ place: Place | null }>()

interface Found {
  views?: SatelliteViews
  problem?: string
}
async function search(place: Place, signal: AbortSignal): Promise<Found> {
  try {
    return { views: await findSatelliteViews(place, signal) }
  } catch (error) {
    return { problem: errorText(error) }
  }
}
const { result, status, load } = useAreaSearch(
  () => props.place,
  'Looking for satellite photos…',
  search,
)
const views = computed(() =>
  [result.value?.views?.yearAgo, result.value?.views?.latest].filter(
    (view): view is SatelliteView => Boolean(view),
  ),
)
/** Addresses of the pictures that did not load. */
const failed = ref<string[]>([])
watch(result, () => {
  failed.value = []
})
</script>

<template>
  <output class="note" :class="{ error: result?.problem }" aria-label="Satellite search">{{
    result?.problem ?? status
  }}</output>
  <div v-if="result?.problem" class="actions">
    <button type="button" class="button" @click="load">Try again</button>
  </div>
  <p v-if="result?.views && !views.length" class="finding">
    No clear satellite photo was found for this location.
  </p>
  <template v-if="views.length">
    <h5>From above, about 2 km across</h5>
    <p v-if="!result?.views?.latest" class="finding">
      No clear photo from the last few months was found. This one is about a year old.
    </p>
    <p v-else-if="!result.views.yearAgo" class="finding">
      No clear photo from a year ago was found to compare with.
    </p>
    <div class="views">
      <figure v-for="{ day, url } in views" :key="url">
        <p v-if="failed.includes(url)" class="note error">This photo did not load.</p>
        <div v-else class="photo">
          <img
            :src="url"
            :alt="`Satellite photo of the area on ${formatDay(day)}, with the property in the middle`"
            width="512"
            height="512"
            loading="lazy"
            @error="failed.push(url)"
          />
          <span class="marker" aria-hidden="true" />
        </div>
        <figcaption>{{ formatDay(day) }}</figcaption>
      </figure>
    </div>
    <p class="note">
      Look for green or open land that has turned bare or grey, which can be a new building site.
      Each pixel is 10 m, so single houses do not show, and dry grass can also look bare. Contains
      modified Copernicus Sentinel data, through
      <a
        href="https://planetarycomputer.microsoft.com/dataset/sentinel-2-l2a"
        target="_blank"
        rel="noopener noreferrer"
        >Microsoft Planetary Computer<span class="sr-only"> in a new tab</span></a
      >.
    </p>
  </template>
  <p v-if="place">
    <a :href="satelliteMapUrl(place)" target="_blank" rel="noopener noreferrer"
      >Sharper satellite view on Google Maps<span class="sr-only"> in a new tab</span></a
    >, which may be a few years old. Visit the area before you decide.
  </p>
</template>

<style scoped>
.note + p {
  margin-top: 8px;
}
h5 {
  margin: 8px 0 0;
  color: var(--soft);
  font-size: 14px;
  font-weight: 500;
}
.views {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 12px;
}
figure {
  margin: 0;
}
.photo {
  position: relative;
}
img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 8px;
}
.marker {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 14px;
  height: 14px;
  border: 2px solid #fff;
  border-radius: 50%;
  outline: 1px solid #000;
  transform: translate(-50%, -50%);
}
figcaption {
  margin-top: 4px;
  color: var(--soft);
  font-size: 13px;
}
</style>
