<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Property } from '../model/document'
import { PROPERTY_LIMITS } from '../model/fields'
import { updateProperty } from '../model/store'
import NumberField from './NumberField.vue'

const { property } = defineProps<{ property: Property }>()
const nameField = ref<HTMLInputElement>()
onMounted(() => {
  if (!property.name && property.price === null) nameField.value?.focus()
})

const editable = <
  K extends 'name' | 'area' | 'rentSource' | 'date' | 'isNewBuild' | 'url' | 'notes',
>(
  key: K,
) =>
  computed({
    get: () => property[key],
    set: (value) => {
      updateProperty(property, { [key]: value })
    },
  })
const name = editable('name')
const area = editable('area')
const rentSource = editable('rentSource')
const date = editable('date')
const isNewBuild = editable('isNewBuild')
const url = editable('url')
const notes = editable('notes')

const money = [
  { key: 'price', label: 'Asking price' },
  { key: 'rent', label: 'Rent per month' },
  { key: 'levies', label: 'Levies per month', hint: 'From the listing or body corporate.' },
  {
    key: 'rates',
    label: 'Rates and taxes per month',
    hint: 'From the municipal account.',
  },
  { key: 'size', label: 'Floor size' },
] as const
</script>

<template>
  <section class="card stack">
    <h2>Property</h2>
    <div class="fields">
      <div class="field">
        <label for="name">Name</label>
        <div class="control">
          <input id="name" ref="nameField" v-model="name" autocomplete="off" />
        </div>
      </div>
      <div class="field">
        <label for="area">Area</label>
        <div class="control"><input id="area" v-model="area" autocomplete="off" /></div>
      </div>
      <NumberField
        v-for="field in money"
        :key="field.key"
        :model-value="property[field.key]"
        :label="field.label"
        :hint="'hint' in field ? field.hint : undefined"
        :limits="PROPERTY_LIMITS[field.key]"
        optional
        @update:model-value="updateProperty(property, { [field.key]: $event })"
      />
      <div class="field">
        <label for="rent-source">Where the rent figure comes from</label>
        <div class="control">
          <input id="rent-source" v-model="rentSource" autocomplete="off" />
        </div>
      </div>
      <div class="field">
        <label for="date">Date checked</label>
        <div class="control"><input id="date" v-model="date" type="date" /></div>
      </div>
    </div>
    <label class="check">
      <input v-model="isNewBuild" type="checkbox" />
      <span>Bought new from a VAT-registered developer, so there is no transfer duty</span>
    </label>
    <div class="field">
      <label for="url">Listing link</label>
      <div class="control"><input id="url" v-model="url" type="url" autocomplete="off" /></div>
    </div>
    <div class="field">
      <label for="notes">Notes</label>
      <div class="control"><textarea id="notes" v-model="notes" rows="3" /></div>
    </div>
  </section>
</template>
