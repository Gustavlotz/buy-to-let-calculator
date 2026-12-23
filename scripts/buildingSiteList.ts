import type { BuildingSite } from '../app/location/supply/buildingSiteTypes.ts'

export const LIST_VERSION = 1
/** Older entries are mostly finished buildings that nobody updated on the map. */
const EDITED_YEARS = 3
const YEAR = 365.25 * 24 * 60 * 60 * 1000
/** There were 4 888 on 2026-12-23. */
const FEWEST = 2000

export const QUERY =
  '[out:json][timeout:85];area["ISO3166-1"="ZA"][admin_level=2]->.country;(way["landuse"~"^(construction|brownfield|greenfield)$"](area.country);way["building"="construction"](area.country););out tags center meta;'

const LAND = new Map([
  ['brownfield', 'cleared for rebuilding'],
  ['greenfield', 'open land set aside for building'],
])
/** Values of the `construction` tag that say nothing about the building. */
const VAGUE = new Set(['yes', 'building', 'unclassified'])

interface Way {
  id: number
  timestamp: string
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

function readSite({ id, timestamp, center, tags = {} }: Way): BuildingSite[] {
  if (!center) return []
  const land = LAND.get(tags.landuse ?? '')
  const type = tags.construction ?? tags.residential ?? ''
  return [
    {
      id: `way/${id}`,
      kind: land ? 'land' : 'building',
      name: tags.name ?? '',
      about: land ?? (VAGUE.has(type) ? '' : type.replaceAll('_', ' ')),
      latitude: Number(center.lat.toFixed(5)),
      longitude: Number(center.lon.toFixed(5)),
      editedOn: timestamp.slice(0, 10),
    },
  ]
}

/** The answer also names the mappers. Never save those. */
export function readSites(answer: unknown, now: Date): BuildingSite[] {
  const { elements = [], remark } = answer as { elements?: Way[]; remark?: string }
  // Overpass sends what it has so far when it runs out of time or memory.
  if (remark?.includes('error')) throw new Error(remark)
  if (elements.length < FEWEST) {
    throw new Error(`Only ${elements.length} results, which looks wrong`)
  }
  return elements
    .filter(({ timestamp }) => now.getTime() - Date.parse(timestamp) < EDITED_YEARS * YEAR)
    .flatMap((way) => readSite(way))
}
