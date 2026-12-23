<script setup lang="ts">
import PropertyDetail from '../../components/PropertyDetail.vue'
import { PROPERTY_TABS } from '../../components/propertyTabs'
import { results } from '../../model/store'

const route = useRoute('properties-id')
const property = computed(
  () => results.value.find(({ property }) => property.id === route.params.id)?.property,
)
/** Kept in the address, so a reload and the back button return to the same tab. */
const tab = computed(
  () => PROPERTY_TABS.find(({ key }) => key === route.query.tab)?.key ?? 'property',
)
</script>

<template>
  <PropertyDetail
    v-if="property"
    :key="property.id"
    :tab="tab"
    :property="property"
    @update:tab="navigateTo({ query: { ...route.query, tab: $event } })"
    @close="navigateTo('/')"
    @open="navigateTo(`/properties/${encodeURIComponent($event)}`)"
    @assumptions="navigateTo('/assumptions')"
  />
  <p v-else class="card">
    This property is not saved in this browser. <NuxtLink to="/">See all properties</NuxtLink>
  </p>
</template>
