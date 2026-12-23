import { isInPolygon, type Coordinates, type Polygon } from '../shared'
import { addMonths, today } from './developmentDates'

/** Sentinel-2 photos, about every five days, without a key. See the README for the terms. */
const API = 'https://planetarycomputer.microsoft.com/api'
const COLLECTION = 'sentinel-2-l2a'
/** From the middle to each side of the picture. A pixel is 10 m. */
const HALF_WIDTH_KM = 1
const KM_PER_DEGREE = 111.2
const PIXELS = 512
/** Percentage of the whole photo, which is about 110 km wide. The picture itself is checked too. */
const MAX_CLOUD = 40
/** The part of the picture that clouds and their shadows may cover. */
const MAX_HIDDEN = 0.05
/** Shadow, two kinds of cloud, and thin high cloud, in the photo's own map of what each pixel is. */
const HIDDEN_CLASSES = new Set([3, 8, 9, 10])
/** How many days to check for clouds before giving up. */
const MAX_CHECKS = 6
const LATEST_MONTHS = 4
/** How far the older photo may be from exactly a year ago. */
const SPREAD_MONTHS = 2

export interface SatelliteView {
  day: string
  url: string
}
export interface SatelliteViews {
  latest: SatelliteView | null
  /** From about the same season, so that the plants look alike. */
  yearAgo: SatelliteView | null
}

interface Photo {
  id: string
  geometry:
    { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] }
  properties: { datetime: string }
}
/** How many pixels there are of each class: the counts, then the classes. */
interface Statistics {
  properties: { statistics: { SCL_b1: { histogram: [number[], number[]] } } }
}
interface Answer {
  features?: Photo[]
}

/** Google's own satellite view, which is sharper but has no date. */
export const satelliteMapUrl = ({ latitude, longitude }: Coordinates): string =>
  `https://www.google.com/maps/@?${new URLSearchParams({
    api: '1',
    map_action: 'map',
    center: `${latitude},${longitude}`,
    zoom: '18',
    basemap: 'satellite',
  })}`

function boxAround({ latitude, longitude }: Coordinates) {
  const up = HALF_WIDTH_KM / KM_PER_DEGREE
  const side = up / Math.cos((latitude * Math.PI) / 180)
  return {
    west: longitude - side,
    south: latitude - up,
    east: longitude + side,
    north: latitude + up,
  }
}
type Box = ReturnType<typeof boxAround>

/** Near the edge of a photo, part of the picture would be blank. */
function covers({ geometry }: Photo, { west, south, east, north }: Box): boolean {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  return polygons.some((polygon) =>
    [west, east].every((longitude) =>
      [south, north].every((latitude) => isInPolygon(polygon, { latitude, longitude })),
    ),
  )
}

function explain(error: unknown, signal?: AbortSignal): never {
  if (signal?.aborted) throw error
  throw new Error('Could not reach the satellite photos. Check your connection.')
}
const dayOf = ({ properties }: Photo): string => properties.datetime.slice(0, 10)

/** One photo a day without much cloud that shows the whole box, with the newest first. */
async function findPhotos(
  place: Coordinates,
  period: { from: string; to: string },
  signal?: AbortSignal,
): Promise<Photo[]> {
  const response = await fetch(`${API}/stac/v1/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      collections: [COLLECTION],
      intersects: { type: 'Point', coordinates: [place.longitude, place.latitude] },
      datetime: `${period.from}T00:00:00Z/${period.to}T23:59:59Z`,
      query: { 'eo:cloud_cover': { lt: MAX_CLOUD } },
      sortby: [{ field: 'datetime', direction: 'desc' }],
      fields: { include: ['id', 'geometry', 'properties.datetime'], exclude: ['assets', 'links'] },
      limit: 100,
    }),
    signal,
  }).catch((error: unknown) => explain(error, signal))
  const { features } = response.ok ? ((await response.json()) as Answer) : {}
  if (!features) throw new Error('The satellite photos are not available')
  const box = boxAround(place)
  const byDay = new Map<string, Photo>()
  for (const photo of features.filter((found) => covers(found, box))) {
    if (!byDay.has(dayOf(photo))) byDay.set(dayOf(photo), photo)
  }
  return [...byDay.values()]
}

async function isClear({ id }: Photo, place: Coordinates, signal?: AbortSignal): Promise<boolean> {
  const { west, south, east, north } = boxAround(place)
  const query = new URLSearchParams({
    collection: COLLECTION,
    item: id,
    assets: 'SCL',
    asset_bidx: 'SCL|1',
    categorical: 'true',
    max_size: '256',
  })
  const outline = [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ]
  const response = await fetch(`${API}/data/v1/item/statistics?${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [outline] },
    }),
    signal,
  }).catch((error: unknown) => explain(error, signal))
  if (!response.ok) throw new Error('The satellite photos could not be checked for clouds')
  const { properties } = (await response.json()) as Statistics
  const [counts, classes] = properties.statistics.SCL_b1.histogram
  const total = counts.reduce((sum, count) => sum + count, 0)
  const hidden = counts.filter((_, index) => HIDDEN_CLASSES.has(classes[index] ?? 0))
  return total > 0 && hidden.reduce((sum, count) => sum + count, 0) / total <= MAX_HIDDEN
}

/** One at a time, because the first is often clear. */
async function findClear(
  [photo, ...others]: Photo[],
  place: Coordinates,
  signal?: AbortSignal,
): Promise<SatelliteView | null> {
  if (!photo) return null
  return (await isClear(photo, place, signal))
    ? toView(photo, place)
    : findClear(others, place, signal)
}

function toView(photo: Photo, place: Coordinates): SatelliteView {
  const { west, south, east, north } = boxAround(place)
  const box = [west, south, east, north].map((degrees) => degrees.toFixed(5)).join(',')
  const query = new URLSearchParams({
    collection: COLLECTION,
    item: photo.id,
    assets: 'visual',
    asset_bidx: 'visual|1,2,3',
    nodata: '0',
  })
  return {
    day: dayOf(photo),
    url: `${API}/data/v1/item/bbox/${box}/${PIXELS}x${PIXELS}.png?${query}`,
  }
}

/** The newest clear photo around the place, and one from about a year ago. */
export async function findSatelliteViews(
  place: Coordinates,
  signal?: AbortSignal,
): Promise<SatelliteViews> {
  const now = today()
  const target = addMonths(now, -12)
  const gap = ({ properties }: Photo) =>
    Math.abs(Date.parse(properties.datetime) - Date.parse(target))
  const [recent, older] = await Promise.all([
    findPhotos(place, { from: addMonths(now, -LATEST_MONTHS), to: now }, signal),
    findPhotos(
      place,
      { from: addMonths(target, -SPREAD_MONTHS), to: addMonths(target, SPREAD_MONTHS) },
      signal,
    ),
  ])
  const nearest = older.toSorted((a, b) => gap(a) - gap(b))
  const [latest, yearAgo] = await Promise.all([
    findClear(recent.slice(0, MAX_CHECKS), place, signal),
    findClear(nearest.slice(0, MAX_CHECKS), place, signal),
  ])
  return { latest, yearAgo }
}
