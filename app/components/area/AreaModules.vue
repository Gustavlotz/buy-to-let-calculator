<script setup lang="ts">
import JobsModule from './JobsModule.vue'
import MunicipalServicesModule from './MunicipalServicesModule.vue'
import SafetyModule from './SafetyModule.vue'
import SchoolsModule from './SchoolsModule.vue'
import SupplyModule from './SupplyModule.vue'
import TransportModule from './TransportModule.vue'
import TravelModule from './TravelModule.vue'
import WaterModule from './WaterModule.vue'
import TabPanel from '../TabPanel.vue'
import type { Place } from '../../location/shared'
import type { Property } from '../../model/document'
import { updateProperty } from '../../model/store'

defineProps<{
  /** The place found by the location lookup, or null while there is none. */
  place: Place | null
  property: Property
  /** The open tab. */
  tab: string
}>()
</script>

<template>
  <TabPanel name="schools" :active="tab">
    <SchoolsModule
      :place="place"
      :notes="property.schoolNotes"
      @update:notes="updateProperty(property, { schoolNotes: $event })"
    />
  </TabPanel>
  <TabPanel name="transport" :active="tab">
    <TransportModule
      :place="place"
      :notes="property.transportNotes"
      @update:notes="updateProperty(property, { transportNotes: $event })"
    />
  </TabPanel>
  <TabPanel name="travel" :active="tab">
    <TravelModule :place="place" />
  </TabPanel>
  <TabPanel name="jobs" :active="tab">
    <JobsModule
      :place="place"
      :notes="property.jobNotes"
      @update:notes="updateProperty(property, { jobNotes: $event })"
    />
  </TabPanel>
  <TabPanel name="safety" :active="tab">
    <SafetyModule
      :place="place"
      :notes="property.safetyNotes"
      :station="property.policeStation"
      @update:notes="updateProperty(property, { safetyNotes: $event })"
      @update:station="updateProperty(property, { policeStation: $event })"
    />
  </TabPanel>
  <TabPanel name="water" :active="tab">
    <WaterModule
      :place="place"
      :notes="property.waterNotes"
      @update:notes="updateProperty(property, { waterNotes: $event })"
    />
  </TabPanel>
  <TabPanel name="municipal" :active="tab">
    <MunicipalServicesModule
      :place="place"
      :notes="property.municipalNotes"
      @update:notes="updateProperty(property, { municipalNotes: $event })"
    />
  </TabPanel>
  <TabPanel name="supply" :active="tab">
    <SupplyModule
      :place="place"
      :notes="property.supplyNotes"
      :checks="property.supplyChecks"
      :area="property.area"
      @update:notes="updateProperty(property, { supplyNotes: $event })"
      @update:checks="updateProperty(property, { supplyChecks: $event })"
    />
  </TabPanel>
</template>
