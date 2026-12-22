<script setup lang="ts">
import PropertyDetail from '../../components/PropertyDetail.vue'
import { results } from '../../model/store'

const route = useRoute('properties-id')
const property = computed(
  () => results.value.find(({ property }) => property.id === route.params.id)?.property,
)
</script>

<template>
  <PropertyDetail
    v-if="property"
    :key="property.id"
    :property="property"
    @close="navigateTo('/')"
    @open="navigateTo(`/properties/${encodeURIComponent($event)}`)"
    @assumptions="navigateTo('/assumptions')"
  />
  <p v-else class="card">
    This property is not saved in this browser. <NuxtLink to="/">See all properties</NuxtLink>
  </p>
</template>
