import { distanceKm, type Coordinates } from './distance'
import type { Place } from './googlePlaces'
import { createListLoader } from './listLoader'
import type { NearbyGroup, NearbyItem } from './nearbyGroup'
import { findNearbyOnce } from './nearbyOnce'
import type { ListedRoute, ListedStop, SourceId, TransportList } from './transportTypes'

export interface TransportResult {
  groups: NearbyGroup[]
  /** Whether a city's own list covers the taxi ranks here. */
  hasCityRanks: boolean
  /** Whether part of the list has never been downloaded. */
  isPartial: boolean
}

const SOURCES: Record<SourceId, string> = {
  capeTown: 'City of Cape Town',
  johannesburg: 'City of Johannesburg',
  ekurhuleni: 'City of Ekurhuleni',
  durban: 'eThekwini (Durban)',
  osm: 'OpenStreetMap',
}
const LIMIT = 20
const OLD_AFTER_YEARS = 5
const BUS_RADIUS_KM = 2
const ROUTE_RADIUS_KM = 0.5
const CITY_RANK_RADIUS_KM = 10
/** The widest of the groups below. */
const STOPS_RADIUS_KM = 10
const STOP_GROUPS: {
  title: string
  kind: ListedStop['kind']
  radiusKm: number
  /** Without this part of the list, finding nothing means nothing. */
  part: string
}[] = [
  { title: 'Train stations', kind: 'train', radiusKm: 10, part: 'osmStations' },
  { title: 'Bus stops', kind: 'bus', radiusKm: BUS_RADIUS_KM, part: 'osmBusStops' },
  { title: 'Minibus taxi ranks', kind: 'taxi', radiusKm: 5, part: 'osmRanks' },
  { title: 'Motorway junctions', kind: 'junction', radiusKm: 10, part: 'osmJunctions' },
]
const ROUTE_GROUPS: { title: string; kind: ListedRoute['kind'] }[] = [
  { title: 'MyCiTi routes', kind: 'bus' },
  { title: 'Minibus taxi routes', kind: 'taxi' },
]

const loadList = createListLoader<TransportList>('/transport-list.json', 'transport list')

const KM_PER_DEGREE = 111.195

/** Close to a point the earth is flat enough to measure on a grid of kilometres. */
export function distanceToRoute(
  { latitude, longitude }: Coordinates,
  { paths }: Pick<ListedRoute, 'paths'>,
): number {
  const kmPerLongitude = KM_PER_DEGREE * Math.cos((latitude * Math.PI) / 180)
  let nearest = Infinity
  for (const path of paths) {
    let previous: [number, number] | undefined
    for (const [pointLongitude, pointLatitude] of path) {
      const point: [number, number] = [
        (pointLongitude - longitude) * kmPerLongitude,
        (pointLatitude - latitude) * KM_PER_DEGREE,
      ]
      nearest = Math.min(nearest, distanceToLine(previous ?? point, point))
      previous = point
    }
  }
  return nearest
}

/** From the origin to the line between two points. */
function distanceToLine([x1, y1]: [number, number], [x2, y2]: [number, number]): number {
  const [dx, dy] = [x2 - x1, y2 - y1]
  const length = dx ** 2 + dy ** 2
  const along = length === 0 ? 0 : Math.min(1, Math.max(0, -(x1 * dx + y1 * dy) / length))
  return Math.hypot(x1 + along * dx, y1 + along * dy)
}

/** How close two stops of a kind must be to count as one. Ranks and stations are large. */
const SAME_WITHIN_KM: Record<ListedStop['kind'], number> = {
  train: 0.3,
  bus: 0.1,
  taxi: 0.3,
  junction: 0.6,
}

/** Gautrain and Metrorail stations are often side by side, but are different trains. */
const isGautrain = ({ kind, name, about = '' }: ListedStop) =>
  kind === 'train' && /gautrain/i.test(`${name} ${about}`)

function isSamePlace(a: ListedStop, b: ListedStop): boolean {
  return (
    a.kind === b.kind &&
    // Neighbours in one list are different stops, unless they share a name.
    (a.source !== b.source || a.name === b.name) &&
    isGautrain(a) === isGautrain(b) &&
    distanceKm(a, b) <= SAME_WITHIN_KM[a.kind]
  )
}

/** A city's own stop wins over the same one on OpenStreetMap, and a newer survey over an older. */
export function removeDuplicates(stops: ListedStop[]): ListedStop[] {
  const bestFirst = stops.toSorted(
    (a, b) =>
      Number(a.source === 'osm') - Number(b.source === 'osm') || (b.year ?? 0) - (a.year ?? 0),
  )
  const kept: ListedStop[] = []
  for (const stop of bestFirst) {
    if (!kept.some((other) => isSamePlace(other, stop))) kept.push(stop)
  }
  return kept
}

const mapsUrl = (query: string) =>
  `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`

function toItem(stop: ListedStop, distance: number): NearbyItem {
  const { name, about, year, source, latitude, longitude } = stop
  const origin = year ? `${SOURCES[source]}, ${year}` : SOURCES[source]
  return {
    placeId: `${name} ${latitude} ${longitude}`,
    name,
    url: mapsUrl(`${latitude},${longitude}`),
    distanceKm: distance,
    about: about ? `${about} (${origin})` : origin,
    isOldSurvey: year !== undefined && new Date().getFullYear() - year > OLD_AFTER_YEARS,
  }
}

function findRoutes(place: Place, routes: ListedRoute[]): NearbyGroup[] {
  return ROUTE_GROUPS.map(({ title, kind }) => {
    const byEnds = new Map<string, NearbyItem>()
    for (const route of routes.filter((item) => item.kind === kind)) {
      const distance = distanceToRoute(place, route)
      // Each direction is listed: "Bellville – Sea Point" and "Sea Point – Bellville".
      const ends = route.name
        .split(' – ')
        .toSorted((a, b) => a.localeCompare(b))
        .join(' – ')
      const known = byEnds.get(ends)
      if (distance > ROUTE_RADIUS_KM || (known && known.distanceKm <= distance)) continue
      byEnds.set(ends, {
        placeId: route.name,
        name: route.name,
        distanceKm: distance,
        about: SOURCES[route.source],
      })
    }
    const items = [...byEnds.values()].toSorted((a, b) => a.distanceKm - b.distanceKm)
    return { title, radiusKm: ROUTE_RADIUS_KM, items }
  }).filter(({ items }) => items.length > 0)
}

/** From the saved list, so nothing is sent to Google. */
export async function findTransport(place: Place): Promise<TransportResult> {
  const { parts, missing } = await loadList()
  const all = Object.values(parts)
  const around = all
    .flatMap(({ stops }) => stops)
    .filter((stop) => distanceKm(place, stop) <= STOPS_RADIUS_KM)
  const nearby = removeDuplicates(around)
    .map((stop) => ({ stop, distance: distanceKm(place, stop) }))
    .toSorted((a, b) => a.distance - b.distance)
  const stops = STOP_GROUPS.flatMap(({ title, kind, radiusKm, part }) => {
    const items = nearby
      .filter(({ stop, distance }) => stop.kind === kind && distance <= radiusKm)
      .slice(0, LIMIT)
      .map(({ stop, distance }) => toItem(stop, distance))
    return items.length === 0 && missing.includes(part) ? [] : [{ title, radiusKm, items }]
  })
  return {
    groups: [
      ...stops,
      ...findRoutes(
        place,
        all.flatMap(({ routes }) => routes),
      ),
    ],
    hasCityRanks: nearby.some(
      ({ stop, distance }) =>
        stop.kind === 'taxi' && stop.source !== 'osm' && distance <= CITY_RANK_RADIUS_KM,
    ),
    isPartial: missing.length > 0,
  }
}

/** Bus stops from Google, for places where the saved list has none. Billed for each new place. */
export async function findBusStops(
  apiKey: string,
  place: Place,
  signal?: AbortSignal,
): Promise<NearbyGroup> {
  const items = await findNearbyOnce(
    apiKey,
    place,
    {
      includedTypes: ['bus_station', 'bus_stop'],
      rankPreference: 'DISTANCE',
      radiusKm: BUS_RADIUS_KM,
      limit: 10,
    },
    signal,
  )
  return { title: 'Bus stops', radiusKm: BUS_RADIUS_KM, items, isFromGoogle: true }
}
