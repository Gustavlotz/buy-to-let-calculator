<script setup lang="ts">
import JobsModule from './JobsModule.vue'
import MunicipalServicesModule from './MunicipalServicesModule.vue'
import SafetyModule from './SafetyModule.vue'
import SchoolsModule from './SchoolsModule.vue'
import TransportModule from './TransportModule.vue'
import WaterModule from './WaterModule.vue'
import type { Place } from '../../location/googlePlaces'

/** The place found by the location lookup, or null while there is none. */
defineProps<{ place: Place | null }>()
</script>

<template>
  <section class="card stack">
    <div>
      <h2>Area</h2>
      <p class="muted">
        {{
          place
            ? 'What is around the location chosen above.'
            : 'Choose a location above first. These will use it.'
        }}
      </p>
    </div>
    <SchoolsModule :place="place" />
    <TransportModule :place="place" />
    <JobsModule :place="place" />
    <SafetyModule :place="place" />
    <WaterModule :place="place" />
    <MunicipalServicesModule :place="place" />
  </section>
</template>
