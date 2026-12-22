import { distanceKm } from './distance'
import type { Place } from './googlePlaces'
import { createListLoader } from './listLoader'
import type { NearbyGroup } from './nearbyGroup'
import { findNearbyOnce } from './nearbyOnce'

export interface ListedSchool {
  /** The department's EMIS number. */
  id: string
  name: string
  /** May be empty. */
  town: string
  kind: 'primary' | 'high' | 'combined' | 'special'
  /** Public or independent, and whether it charges fees when the list is clear about that. */
  about: string
  latitude: number
  longitude: number
}

/** The file that `scripts/update-schools.ts` saves. */
export interface SchoolList {
  version: number
  /** Of the spreadsheet it was read from, to notice a new one. */
  fingerprint: string
  checkedOn: string
  /** When the department last changed the spreadsheet, as YYYY-MM-DD. May be empty. */
  listDate: string
  schools: ListedSchool[]
}

const RADIUS_KM = 10
const LIMIT = 20
const GROUPS: { title: string; kind: ListedSchool['kind'] }[] = [
  { title: 'Primary schools', kind: 'primary' },
  { title: 'High schools', kind: 'high' },
  { title: 'Primary and high in one', kind: 'combined' },
  { title: 'Special needs schools', kind: 'special' },
]

const loadList = createListLoader<SchoolList>('/school-list.json', 'official school list')

function toMapsUrl({ name, town }: ListedSchool): string {
  const query = [name, town, 'South Africa'].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`
}

/** From the Department of Basic Education's list, so nothing is sent to Google. */
export async function findSchools(
  place: Place,
): Promise<{ listDate: string; groups: NearbyGroup[] }> {
  const { listDate, schools } = await loadList()
  const nearby = schools
    .map((school) => ({ school, distance: distanceKm(place, school) }))
    .filter(({ distance }) => distance <= RADIUS_KM)
    .toSorted((a, b) => a.distance - b.distance)
  const groups = GROUPS.map(({ title, kind }) => ({
    title,
    radiusKm: RADIUS_KM,
    items: nearby
      .filter(({ school }) => school.kind === kind)
      .slice(0, LIMIT)
      .map(({ school, distance }) => ({
        placeId: school.id,
        name: school.name,
        url: toMapsUrl(school),
        distanceKm: distance,
        about: school.about,
      })),
  }))
  return { listDate, groups }
}

const UNIVERSITY_RADIUS_KM = 30

/** From Google, because the department's list has no universities. */
export async function findUniversities(
  apiKey: string,
  place: Place,
  signal?: AbortSignal,
): Promise<NearbyGroup> {
  const places = await findNearbyOnce(
    apiKey,
    place,
    {
      includedPrimaryTypes: ['university'],
      excludedTypes: ['primary_school', 'secondary_school'],
      // Google also gives small colleges this type.
      rankPreference: 'POPULARITY',
      radiusKm: UNIVERSITY_RADIUS_KM,
      limit: 5,
    },
    signal,
  )
  // Google labels a few schools as universities. The official list says which.
  const official = await loadList().catch(() => null)
  const listed = new Set(official?.schools.map(({ name }) => name.toLowerCase()))
  return {
    title: 'Well-known universities',
    radiusKm: UNIVERSITY_RADIUS_KM,
    items: places.filter(({ name }) => !listed.has(name.toLowerCase())),
    isFromGoogle: true,
  }
}
