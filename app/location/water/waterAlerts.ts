import { createListLoader, isInPolygon, type Coordinates, type Polygon } from '../shared'
import { isAboutWater, type Suburb, type WaterList } from './waterTypes'

const URL_OF_ALERTS = 'https://service-alerts.cct-datascience.xyz/v1.3/service-alerts/current'

/** The feed keeps some closed alerts for years. */
const HIDDEN_STATUSES = new Set(['Closed', 'Issue Resolved', 'Draft'])

export interface WaterAlert {
  id: number
  title: string
  location: string
  isPlanned: boolean
  start: string
  /** Null when the City gave no time. */
  expectedEnd: string | null
  /** Whether the City's map of the alert has the place in it, and not only the suburb's name. */
  coversPlace: boolean
}

interface SourceAlert {
  Id: number
  service_area: string
  title: string
  area: string
  location: string | null
  planned: boolean
  status: string
  start_timestamp: string
  forecast_end_timestamp: string | null
  /** A polygon or several, as well-known text. */
  geospatial_footprint: string | null
}

export const loadWaterList = createListLoader<WaterList>('/water-list.json', 'list of water alerts')

/** The suburb with the place in it, which only Cape Town has. */
export function findSuburb({ suburbs }: WaterList, place: Coordinates): Suburb | undefined {
  return suburbs.find(({ polygons }) => polygons.some((polygon) => isInPolygon(polygon, place)))
}

/** Reads "POLYGON ((x y, x y), (x y, x y))" and "MULTIPOLYGON (((x y, x y)), ((x y, x y)))". */
function readFootprint(text: string): Polygon[] {
  return text.split(/\)\s*\)\s*,/).map((polygon) =>
    polygon
      .split(/[()]/)
      .filter((part) => /\d/.test(part))
      .map((ring) =>
        ring.split(',').map((position) => {
          const [x, y] = position.trim().split(/\s+/)
          return [Number(x), Number(y)]
        }),
      ),
  )
}

async function fetchAlerts(kind: string, signal?: AbortSignal): Promise<SourceAlert[]> {
  const response = await fetch(`${URL_OF_ALERTS}/${kind}`, { signal }).catch((error: unknown) => {
    if (signal?.aborted) throw error
    throw new Error("Could not reach Cape Town's service alerts. Check your connection.")
  })
  if (!response.ok) throw new Error("Cape Town's service alerts are not available")
  return (await response.json()) as SourceAlert[]
}

/** The current and planned water alerts for the place or its suburb, with those that cover the place first. */
export async function findWaterAlerts(
  place: Coordinates,
  suburb: string,
  signal?: AbortSignal,
): Promise<WaterAlert[]> {
  const lists = await Promise.all([
    fetchAlerts('unplanned', signal),
    fetchAlerts('planned', signal),
  ])
  return lists
    .flat()
    .filter((alert) => isAboutWater(alert) && !HIDDEN_STATUSES.has(alert.status))
    .map((alert) => ({
      alert,
      coversPlace: readFootprint(alert.geospatial_footprint ?? '').some((polygon) =>
        isInPolygon(polygon, place),
      ),
    }))
    .filter(({ alert, coversPlace }) => coversPlace || alert.area.trim() === suburb)
    .toSorted((a, b) => Number(b.coversPlace) - Number(a.coversPlace))
    .map(({ alert, coversPlace }) => ({
      id: alert.Id,
      title: alert.title.replaceAll(/\s+/g, ' ').trim(),
      location: (alert.location ?? '').replaceAll(/[\s•]+/g, ' ').trim(),
      isPlanned: alert.planned,
      start: alert.start_timestamp,
      expectedEnd: alert.forecast_end_timestamp,
      coversPlace,
    }))
}

/** The middle of the counts, for suburbs that had an alert. */
export function typicalCount({ suburbs }: WaterList): number {
  const counts = suburbs
    .map(({ alerts }) => alerts)
    .filter(Boolean)
    .toSorted((a, b) => a - b)
  return counts[Math.floor(counts.length / 2)] ?? 0
}
