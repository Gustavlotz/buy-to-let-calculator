<script setup lang="ts">
import { computed } from 'vue'
import { formatDay, formatInput } from '../../../format'
import type { Development } from '../../../location/supply'

const props = defineProps<{ developments: Development[]; dateLabel: string }>()

const MAX_SHOWN = 5
const homesText = (homes: number) => `${formatInput(homes)} ${homes === 1 ? 'home' : 'homes'}`
const total = (key: 'homes' | 'flats') =>
  props.developments.reduce((sum, development) => sum + (development[key] ?? 0), 0)

const summary = computed(() => {
  const count = props.developments.length
  if (!count) return 'None found.'
  const sites = `${formatInput(count)} ${count === 1 ? 'site' : 'sites'}`
  if (props.developments.every(({ homes }) => homes === null)) return `${sites}.`
  const flats = total('flats')
  // The source does not mark every block of flats.
  const inFlats = flats ? `, at least ${formatInput(flats)} of them in blocks of flats` : ''
  return `${homesText(total('homes'))} on ${sites}${inFlats}.`
})
const describe = ({ name, detail, homes, date }: Development) =>
  [
    name,
    homes !== null && homesText(homes),
    detail,
    date && `${props.dateLabel} ${formatDay(date)}`,
  ]
    .filter(Boolean)
    .join(', ')
</script>

<template>
  <p class="finding">{{ summary }}</p>
  <template v-if="developments.length">
    <p v-if="developments.length > MAX_SHOWN" class="muted">Showing {{ MAX_SHOWN }}:</p>
    <ul>
      <li v-for="development in developments.slice(0, MAX_SHOWN)" :key="development.id">
        {{ describe(development) }}
      </li>
    </ul>
  </template>
</template>
