<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { Property } from '../model/document'
import { PROPERTY_LIMITS } from '../model/fields'
import NumberField from './NumberField.vue'

const { property } = defineProps<{ property: Property }>()
const nameField = ref<HTMLInputElement>()
onMounted(() => {
  if (!property.name && property.price === null) nameField.value?.focus()
})

const money = [
  { key: 'price', label: 'Asking price' },
  { key: 'rent', label: 'Rent per month' },
  { key: 'levies', label: 'Levies per month' },
  { key: 'rates', label: 'Rates and taxes per month' },
] as const
</script>

<template>
  <section class="card stack">
    <h2>Property</h2>
    <div class="fields">
      <div class="field">
        <label for="name">Name</label>
        <div class="control"><input id="name" ref="nameField" v-model="property.name" autocomplete="off" /></div>
      </div>
      <div class="field">
        <label for="area">Area</label>
        <div class="control"><input id="area" v-model="property.area" autocomplete="off" /></div>
      </div>
      <NumberField
        v-for="field in money"
        :key="field.key"
        v-model="property[field.key]"
        :label="field.label"
        :limits="PROPERTY_LIMITS[field.key]"
        optional
      />
      <div class="field">
        <label for="rent-source">Where the rent figure comes from</label>
        <div class="control">
          <input id="rent-source" v-model="property.rentSource" autocomplete="off" />
        </div>
      </div>
      <div class="field">
        <label for="date">Date checked</label>
        <div class="control"><input id="date" v-model="property.date" type="date" /></div>
      </div>
    </div>
    <label class="check">
      <input v-model="property.isNewBuild" type="checkbox" />
      <span>Bought new from a VAT-registered developer, so there is no transfer duty</span>
    </label>
    <div class="field">
      <label for="url">Listing link</label>
      <div class="control"><input id="url" v-model="property.url" type="url" autocomplete="off" /></div>
    </div>
    <div class="field">
      <label for="notes">Notes</label>
      <div class="control"><textarea id="notes" v-model="property.notes" rows="3" /></div>
    </div>
  </section>
</template>
