import type { Polygon } from '../app/location/shared/polygon.ts'
import { isAboutWater, type Suburb } from '../app/location/water/waterTypes.ts'

export const LIST_VERSION = 1
/** A year has about 4,300, so far fewer means that the source is incomplete. */
const MIN_ALERTS = 1000
/** New alerts come in every day, so a gap means that the source has stopped. */
const MAX_AGE = 14 * 24 * 60 * 60 * 1000
/** There are 778. */
const MIN_SUBURBS = 700

interface Alert {
  Id: number
  service_area: string
  title: string
  area: string
  start_timestamp: string
  request_number: string | null
}

/** Counts each suburb's unplanned water alerts in the 12 months before `now`. */
export function countAlerts(answer: unknown, now: Date): Map<string, number> {
  if (!Array.isArray(answer)) throw new Error('The source did not send a list')
  const from = new Date(now)
  from.setFullYear(from.getFullYear() - 1)
  const requests = new Map<string, Set<string>>()
  let newest = from
  for (const alert of answer as Alert[]) {
    const start = new Date(alert.start_timestamp)
    if (!isAboutWater(alert) || start < from || start > now) continue
    if (start > newest) newest = start
    const suburb = alert.area.trim()
    const inSuburb = requests.get(suburb) ?? new Set()
    // One fault can have several alerts with the same request number.
    requests.set(suburb, inSuburb.add(alert.request_number ?? `alert ${alert.Id}`))
  }
  const counts = [...requests].map(([suburb, { size }]) => [suburb, size] as const)
  const total = counts.reduce((sum, [, count]) => sum + count, 0)
  if (total < MIN_ALERTS) throw new Error(`The source sent only ${total} water alerts`)
  if (now.getTime() - newest.getTime() > MAX_AGE) {
    throw new Error(`The source has no water alerts after ${newest.toISOString().slice(0, 10)}`)
  }
  return new Map(counts)
}

interface GeoJson {
  features?: {
    properties: { OFC_SBRB_NAME: string }
    geometry:
      { type: 'Polygon'; coordinates: Polygon } | { type: 'MultiPolygon'; coordinates: Polygon[] }
  }[]
}

export function readSuburbs(map: unknown, counts: Map<string, number>): Suburb[] {
  const suburbs = ((map as GeoJson).features ?? []).map(({ properties, geometry }) => {
    const name = properties.OFC_SBRB_NAME.trim()
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    return { name, alerts: counts.get(name) ?? 0, polygons }
  })
  if (suburbs.length < MIN_SUBURBS) throw new Error(`The map has only ${suburbs.length} suburbs`)
  return suburbs
}
