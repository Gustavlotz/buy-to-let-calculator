import {
  createListLoader,
  distanceKm,
  findNearbyOnce,
  type Coordinates,
  type NearbyGroup,
  type Place,
} from '../shared'
import { CRIMES, type CrimeList, type CrimeStation } from './crimeTypes'

const POLICE_RADIUS_KM = 15
const NEAREST = 5
const NEW_STATION_RADIUS_KM = 10
/** Below this, a percentage makes a few cases look like a trend. */
const MIN_FOR_PERCENT = 20
/** Below this, visitors and chance count for more than the residents. */
const MIN_RESIDENTS = 2000

export const loadCrime = createListLoader<CrimeList>('/crime-list.json', 'list of crime figures')

export async function findPoliceStations(
  apiKey: string,
  place: Place,
  signal?: AbortSignal,
): Promise<NearbyGroup> {
  const items = await findNearbyOnce(
    apiKey,
    place,
    {
      includedPrimaryTypes: ['police'],
      rankPreference: 'DISTANCE',
      radiusKm: POLICE_RADIUS_KM,
      limit: NEAREST,
    },
    signal,
  )
  return { title: 'Police stations', radiusKm: POLICE_RADIUS_KM, items, isFromGoogle: true }
}

/** The closest stations, which need not include the one responsible for the address. */
export function nearestStations(stations: CrimeStation[], place: Coordinates): CrimeStation[] {
  return stations
    .flatMap((station) =>
      station.position ? [{ station, distance: distanceKm(place, station.position) }] : [],
    )
    .toSorted((a, b) => a.distance - b.distance)
    .slice(0, NEAREST)
    .map(({ station }) => station)
}

/** Stations that opened later have no figures for the years before. */
export const firstYearWithFigures = (
  years: number[],
  { counts }: CrimeStation,
): number | undefined => years.find((_, i) => CRIMES.some(({ key }) => counts[key][i] !== null))

/** Stations nearby that opened after the first year, and so may have taken over part of the area. */
export function newStationsNear(
  { years, stations }: CrimeList,
  { name, position }: CrimeStation,
): { name: string; year: number }[] {
  if (!position) return []
  return stations.flatMap((other) => {
    if (other.name === name || !other.position) return []
    if (distanceKm(position, other.position) > NEW_STATION_RADIUS_KM) return []
    const year = firstYearWithFigures(years, other)
    return year === undefined || year === years[0] ? [] : [{ name: other.name, year }]
  })
}

export interface CrimeTrend {
  label: string
  /** Every year in the list, oldest first. */
  counts: (number | null)[]
  tenYearsAgo: number | null
  fiveYearsAgo: number | null
  latest: number | null
  /** The latest year's cases for every 1 000 residents. */
  perThousand: number | null
}

export function crimeTrends({ years }: CrimeList, station: CrimeStation): CrimeTrend[] {
  const latestYear = years.at(-1) ?? 0
  const residents = station.population ?? 0
  return CRIMES.map(({ key, label }) => {
    const counts = station.counts[key]
    const countIn = (year: number) => counts[years.indexOf(year)] ?? null
    const latest = countIn(latestYear)
    return {
      label,
      counts,
      tenYearsAgo: countIn(latestYear - 10),
      fiveYearsAgo: countIn(latestYear - 5),
      latest,
      perThousand:
        latest === null || residents < MIN_RESIDENTS ? null : (latest / residents) * 1000,
    }
  })
}

/** A difference in cases, or a fraction when there are enough cases for one. */
export type CrimeChange = { cases: number } | { fraction: number }

export function crimeChange(from: number | null, to: number | null): CrimeChange | null {
  if (from === null || to === null) return null
  return from < MIN_FOR_PERCENT ? { cases: to - from } : { fraction: (to - from) / from }
}
