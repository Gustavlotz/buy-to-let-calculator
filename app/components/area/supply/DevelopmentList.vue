<script setup lang="ts">
import { computed } from 'vue'
import { formatDay, formatInput, formatMonth } from '../../../format'
import type { Development } from '../../../location/supply'

const props = defineProps<{ developments: Development[] }>()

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
function describeExpected(expected: Development['expected']): string {
  if (!expected) return ''
  const now = new Date().toISOString().slice(0, 10)
  if (expected.to < now) return 'past the usual time to finish'
  const from = expected.from > now ? `${formatMonth(expected.from)} to ` : 'by '
  return `estimated completion ${from}${formatMonth(expected.to)}`
}
const describe = ({ name, detail, homes, stage, date, expected }: Development) =>
  [
    name,
    homes !== null && homesText(homes),
    detail,
    [stage, date && formatDay(date)].filter(Boolean).join(' '),
    describeExpected(expected),
  ]
    .filter(Boolean)
    .join(', ')
</script>

<template>
  <p class="finding">{{ summary }}</p>
  <template v-if="developments.length">
    <ul>
      <li v-for="development in developments.slice(0, MAX_SHOWN)" :key="development.id">
        {{ describe(development) }}
      </li>
    </ul>
    <details v-if="developments.length > MAX_SHOWN">
      <summary>Show {{ developments.length - MAX_SHOWN }} more</summary>
      <ul>
        <li v-for="development in developments.slice(MAX_SHOWN)" :key="development.id">
          {{ describe(development) }}
        </li>
      </ul>
    </details>
  </template>
</template>
