import { formatDay } from '../../format'
import { createListLoader, distanceKm, type NearbyGroup, type Place } from '../shared'
import type { BuildingSite, BuildingSiteList } from './buildingSiteTypes'
import { satelliteMapUrl } from './satellite'

const NEARBY_KM = 1
const GROUPS = [
  { kind: 'building', title: 'Mapped as being built', unnamed: 'Building site' },
  { kind: 'land', title: 'Mapped as empty or cleared land', unnamed: 'Open land' },
] as const

const loadBuildingSites = createListLoader<BuildingSiteList>(
  '/building-site-list.json',
  'list of building sites',
  ({ checkedOn }) => Boolean(checkedOn),
)

const describe = ({ about, editedOn }: BuildingSite): string =>
  [about, `map changed ${formatDay(editedOn)}`].filter(Boolean).join(', ')

/** What OpenStreetMap has near the place, with the nearest first. Each links to a satellite view. */
export async function findBuildingSites(place: Place): Promise<NearbyGroup[]> {
  const { sites } = await loadBuildingSites()
  const nearby = sites
    .map((site) => ({ site, distance: distanceKm(place, site) }))
    .filter(({ distance }) => distance <= NEARBY_KM)
    .toSorted((a, b) => a.distance - b.distance)
  return GROUPS.map(({ kind, title, unnamed }) => ({
    title,
    radiusKm: NEARBY_KM,
    items: nearby
      .filter(({ site }) => site.kind === kind)
      .map(({ site, distance }) => ({
        placeId: site.id,
        name: site.name || unnamed,
        url: satelliteMapUrl(site),
        about: describe(site),
        distanceKm: distance,
      })),
  }))
}
