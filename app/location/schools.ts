import {
  distanceKm,
  findNearby,
  type NearbyPlace,
  type NearbySearch,
  type Place,
} from './googlePlaces'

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

export interface School extends NearbyPlace {
  about?: string
}

export interface SchoolGroup {
  title: string
  radiusKm: number
  /** Nearest first. */
  schools: School[]
}

const RADIUS_KM = 10
const LIMIT = 20
const GROUPS: { title: string; kind: ListedSchool['kind'] }[] = [
  { title: 'Primary schools', kind: 'primary' },
  { title: 'High schools', kind: 'high' },
  { title: 'Primary and high in one', kind: 'combined' },
  { title: 'Special needs schools', kind: 'special' },
]

async function fetchList(): Promise<SchoolList> {
  const response = await fetch('/school-list.json')
  // Without a server, some hosts answer every address with the app's own page.
  if (!response.ok || !response.headers.get('Content-Type')?.includes('json')) {
    // A published site has the list from the start or not at all.
    const hint = import.meta.dev
      ? ' The first download takes about a minute, so try again shortly.'
      : ''
    throw new Error(`The official school list is not available.${hint}`)
  }
  return (await response.json()) as SchoolList
}

let list: Promise<SchoolList> | undefined

/** Read once and kept until the page is closed, but a failure is tried again. */
function loadList(): Promise<SchoolList> {
  list ??= fetchList().catch((error: unknown) => {
    list = undefined
    throw error
  })
  return list
}

function toMapsUrl({ name, town }: ListedSchool): string {
  const query = [name, town, 'South Africa'].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`
}

/** From the Department of Basic Education's list, so nothing is sent to Google. */
export async function findSchools(
  place: Place,
): Promise<{ listDate: string; groups: SchoolGroup[] }> {
  const { listDate, schools } = await loadList()
  const nearby = schools
    .map((school) => ({ school, distance: distanceKm(place, school) }))
    .filter(({ distance }) => distance <= RADIUS_KM)
    .toSorted((a, b) => a.distance - b.distance)
  const groups = GROUPS.map(({ title, kind }) => ({
    title,
    radiusKm: RADIUS_KM,
    schools: nearby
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

/** Kept until the page is closed, so reopening a property does not pay for the same search. */
const searched = new Map<string, NearbyPlace[]>()

async function searchUniversities(
  apiKey: string,
  place: Place,
  signal?: AbortSignal,
): Promise<NearbyPlace[]> {
  const known = searched.get(place.placeId)
  if (known) return known
  const search: NearbySearch = {
    includedPrimaryTypes: ['university'],
    excludedTypes: ['primary_school', 'secondary_school'],
    // Google also gives small colleges this type.
    rankPreference: 'POPULARITY',
    radiusKm: UNIVERSITY_RADIUS_KM,
    limit: 5,
  }
  const places = await findNearby(apiKey, place, search, signal)
  searched.set(place.placeId, places)
  return places
}

/** From Google, because the department's list has no universities. */
export async function findUniversities(
  apiKey: string,
  place: Place,
  signal?: AbortSignal,
): Promise<SchoolGroup> {
  const places = await searchUniversities(apiKey, place, signal)
  // Google labels a few schools as universities. The official list says which.
  const official = await loadList().catch(() => null)
  const listed = new Set(official?.schools.map(({ name }) => name.toLowerCase()))
  return {
    title: 'Well-known universities',
    radiusKm: UNIVERSITY_RADIUS_KM,
    schools: places.filter(({ name }) => !listed.has(name.toLowerCase())),
  }
}
