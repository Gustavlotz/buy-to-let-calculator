<script setup lang="ts">
import { computed } from 'vue'
import { formatPercent, formatRate } from '../../format'
import {
  crimeChange,
  crimeTrends,
  firstYearWithFigures,
  newStationsNear,
  type CrimeList,
  type CrimeStation,
} from '../../location/safety'

const { list, station } = defineProps<{ list: CrimeList; station: CrimeStation }>()

const [WIDTH, HEIGHT] = [90, 22]
const trends = computed(() => crimeTrends(list, station))
const firstYear = computed(() => firstYearWithFigures(list.years, station))
const latestYear = computed(() => list.years.at(-1) ?? 0)

/** 2025 becomes "2025/26". */
const formatYear = (year: number) => `${year}/${String(year + 1).slice(-2)}`
const newStations = computed(() =>
  newStationsNear(list, station).map(({ name, year }) => `${name} (${formatYear(year)})`),
)
const formatCases = (count: number | null) => count?.toLocaleString('en-ZA') ?? 'No figure'

function formatChange(from: number | null, to: number | null): string {
  const change = crimeChange(from, to)
  if (!change) return 'Unknown'
  const value = 'cases' in change ? change.cases : change.fraction
  const text = 'cases' in change ? String(Math.abs(value)) : formatPercent(Math.abs(value))
  if (value === 0) return 'Same'
  return (value > 0 ? '+' : '\u2212') + text
}

/** Each line has its own scale from zero. Years without a figure are left out. */
function toPoints(counts: (number | null)[]): string {
  const highest = Math.max(1, ...counts.map((count) => count ?? 0))
  const step = WIDTH / Math.max(1, counts.length - 1)
  return counts
    .flatMap((count, index) =>
      count === null ? [] : [`${index * step},${HEIGHT - 1 - (count / highest) * (HEIGHT - 2)}`],
    )
    .join(' ')
}
</script>

<template>
  <p class="note period">
    Cases reported from April {{ latestYear }} to March {{ latestYear + 1 }}, compared with the same
    months 5 and 10 years earlier.
    <template v-if="firstYear">The lines start in April {{ firstYear }}.</template>
  </p>
  <div class="table-scroll" tabindex="0" role="region" aria-label="Change in reported crime">
    <table>
      <thead>
        <tr>
          <th scope="col">Reported cases</th>
          <th scope="col">{{ formatYear(latestYear) }}</th>
          <th scope="col">Since {{ formatYear(latestYear - 5) }}</th>
          <th scope="col">Since {{ formatYear(latestYear - 10) }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="trend in trends" :key="trend.label">
          <th scope="row">
            {{ trend.label }}
            <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" aria-hidden="true">
              <polyline :points="toPoints(trend.counts)" />
            </svg>
          </th>
          <td>
            {{ formatCases(trend.latest) }}
            <div v-if="trend.perThousand !== null" class="from">
              {{ formatRate(trend.perThousand) }} per 1&nbsp;000
            </div>
          </td>
          <td v-for="(from, index) in [trend.fiveYearsAgo, trend.tenYearsAgo]" :key="index">
            {{ formatChange(from, trend.latest) }}
            <div v-if="from !== null" class="from">from {{ formatCases(from) }}</div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <p v-if="newStations.length" class="note">
    Newer stations within 10 km, with the first year they have figures:
    {{ newStations.join(', ') }}. They may have taken over part of this area.
  </p>
</template>

<style scoped>
th,
td {
  padding: 8px 4px;
}
th:first-child {
  padding-left: 0;
}
:is(th, td):last-child {
  padding-right: 0;
}
td {
  white-space: normal;
}
svg {
  display: block;
  width: 80px;
  height: 20px;
}
polyline {
  fill: none;
  stroke: var(--chart);
  stroke-width: 1.5;
}
.from {
  color: var(--muted);
  font-size: 13px;
}
</style>
