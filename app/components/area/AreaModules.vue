<script setup lang="ts">
import JobsModule from './JobsModule.vue'
import MunicipalServicesModule from './MunicipalServicesModule.vue'
import SafetyModule from './SafetyModule.vue'
import SchoolsModule from './SchoolsModule.vue'
import SupplyModule from './SupplyModule.vue'
import TransportModule from './TransportModule.vue'
import TravelModule from './TravelModule.vue'
import WaterModule from './WaterModule.vue'
import type { Place } from '../../location/shared'
import type { Property } from '../../model/document'
import { updateProperty } from '../../model/store'

defineProps<{
  /** The place found by the location lookup, or null while there is none. */
  place: Place | null
  property: Property
}>()
</script>

<template>
  <section class="card stack">
    <div>
      <h2>Area</h2>
      <p class="muted">
        {{
          place
            ? 'What is around the location chosen above.'
            : 'Choose a location above to see what is around it. Notes can be kept without one.'
        }}
      </p>
    </div>
    <SchoolsModule
      :place="place"
      :notes="property.schoolNotes"
      @update:notes="updateProperty(property, { schoolNotes: $event })"
    />
    <TransportModule
      :place="place"
      :notes="property.transportNotes"
      @update:notes="updateProperty(property, { transportNotes: $event })"
    />
    <TravelModule :place="place" />
    <JobsModule
      :place="place"
      :notes="property.jobNotes"
      @update:notes="updateProperty(property, { jobNotes: $event })"
    />
    <SafetyModule
      :place="place"
      :notes="property.safetyNotes"
      :station="property.policeStation"
      @update:notes="updateProperty(property, { safetyNotes: $event })"
      @update:station="updateProperty(property, { policeStation: $event })"
    />
    <WaterModule
      :place="place"
      :notes="property.waterNotes"
      @update:notes="updateProperty(property, { waterNotes: $event })"
    />
    <MunicipalServicesModule
      :place="place"
      :notes="property.municipalNotes"
      @update:notes="updateProperty(property, { municipalNotes: $event })"
    />
    <SupplyModule
      :place="place"
      :notes="property.supplyNotes"
      :checks="property.supplyChecks"
      :area="property.area"
      @update:notes="updateProperty(property, { supplyNotes: $event })"
      @update:checks="updateProperty(property, { supplyChecks: $event })"
    />
  </section>
</template>
