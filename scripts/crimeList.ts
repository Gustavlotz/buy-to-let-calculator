import {
  CRIMES,
  type CrimeKey,
  type CrimeList,
  type CrimeStation,
  type PoliceAreas,
} from '../app/location/safety/crimeTypes.ts'
import type { Polygon } from '../app/location/shared/polygon.ts'

export const LIST_VERSION = 1
/** Ten years of change needs eleven years of figures. */
const YEARS_KEPT = 11
/** There are about 1,170. */
const MIN_STATIONS = 1000
/** All crime. A year without any means that the station was not open or did not report. */
const TOTAL = 'total'
export const CATEGORIES: string[] = [TOTAL, ...CRIMES.map(({ key }) => key)]

/** `period` is a police year such as "2024/25" or a month such as "2025-04". */
export interface CountRow {
  station_id: string
  category: string
  period: string
  count: bigint
}
type Row = Record<string, string>
/** The figures of one station and crime by the calendar year in which each police year starts. */
type Years = Map<number, { yearly?: number; months: number[] }>

export function readCsv(text: string): Row[] {
  const [header = [], ...body] = text
    .trim()
    .split(/\r?\n/)
    // A quoted cell may hold commas. None hold quotes or line breaks.
    .map((line) =>
      [...line.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g)].map((cell) => cell[1] ?? cell[2] ?? ''),
    )
  return body.map((cells) => Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ''])))
}

function groupCounts(rows: CountRow[]): Map<string, Years> {
  const groups = new Map<string, Years>()
  for (const { station_id, category, period, count } of rows) {
    const [, start, separator, end] = /^(\d{4})([/-])(\d{2})$/.exec(period) ?? []
    if (!start) throw new Error(`"${period}" is not a police year or a month`)
    const isMonth = separator === '-'
    const year = Number(start) - (isMonth && Number(end) < 4 ? 1 : 0)
    const key = `${station_id} ${category}`
    const years: Years = groups.get(key) ?? new Map<never, never>()
    const figures = years.get(year) ?? { months: [] }
    if (isMonth) figures.months.push(Number(count))
    else figures.yearly = Number(count)
    groups.set(key, years.set(year, figures))
  }
  return groups
}

/** The yearly figure, or the sum of the months until the police publish one. */
function countIn(years: Years | undefined, year: number): number | null {
  const { yearly, months = [] } = years?.get(year) ?? {}
  if (yearly !== undefined) return yearly
  return months.length === 12 ? months.reduce((sum, count) => sum + count, 0) : null
}

function readPosition({ lat, lon }: Row): CrimeStation['position'] {
  return lat && lon ? { latitude: Number(lat), longitude: Number(lon) } : null
}

export function readCrimeList(
  rows: CountRow[],
  stationsCsv: string,
  populationCsv: string,
): Omit<CrimeList, 'checkedOn'> {
  const groups = groupCounts(rows)
  const population = new Map(
    readCsv(populationCsv).map((row) => [row.station_id, Number(row.population)]),
  )
  const found = new Set([...groups.values()].flatMap((years) => [...years.keys()]))
  const years = [...found]
    .filter((year) => [...groups.values()].some((group) => countIn(group, year) !== null))
    .toSorted((a, b) => a - b)
    .slice(-YEARS_KEPT)

  const stations = readCsv(stationsCsv).flatMap((row): CrimeStation[] => {
    const { id = '', name = '', district = '' } = row
    const isOpen = years.map((year) => Boolean(countIn(groups.get(`${id} ${TOTAL}`), year)))
    if (!isOpen.includes(true)) return []
    const countsOf = (key: CrimeKey) =>
      years.map((year, i) => (isOpen[i] ? countIn(groups.get(`${id} ${key}`), year) : null))
    return [
      {
        name,
        district: district.replace(/ District$/, ''),
        position: readPosition(row),
        population: population.get(id) ?? null,
        counts: Object.fromEntries(
          CRIMES.map(({ key }) => [key, countsOf(key)]),
        ) as CrimeStation['counts'],
      },
    ]
  })
  if (stations.length < MIN_STATIONS)
    throw new Error(`Only ${stations.length} stations have figures`)
  if (new Set(stations.map(({ name }) => name)).size < stations.length) {
    throw new Error('Two stations have the same name')
  }
  for (const { key } of CRIMES) {
    if (!stations.some(({ counts }) => counts[key].at(-1))) throw new Error(`No figures for ${key}`)
  }
  return {
    version: LIST_VERSION,
    years,
    stations: stations.toSorted((a, b) => a.name.localeCompare(b.name)),
  }
}

interface GeoJson {
  features: {
    properties: { id: string }
    geometry:
      { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] }
  }[]
}

export function readPoliceAreas(map: unknown, stationsCsv: string): PoliceAreas {
  const names = new Map(readCsv(stationsCsv).map(({ id, name }) => [id, name]))
  const areas = (map as GeoJson).features.flatMap(({ properties, geometry }) => {
    const station = names.get(properties.id)
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    return station ? [{ station, polygons }] : []
  })
  if (areas.length < MIN_STATIONS) throw new Error(`Only ${areas.length} stations have an area`)
  return { version: LIST_VERSION, areas }
}
