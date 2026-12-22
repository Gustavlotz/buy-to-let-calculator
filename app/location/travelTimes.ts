import { requestGoogle } from './googleApi'
import type { Place } from './googlePlaces'

/**
 * Google Routes API, called straight from the browser.
 * https://developers.google.com/maps/documentation/routes (checked 2026-12-22)
 *
 * Google's terms do not allow saving travel times, so they are fetched again for each visit.
 */
const API = 'https://routes.googleapis.com/directions/v2:computeRoutes'

export type TravelMode = 'DRIVE' | 'TRANSIT'

export interface TravelTime {
  minutes: number
  /** Google may answer a public transport search with a walk. */
  isWalk: boolean
}

interface RoutesResponse {
  routes?: { duration: string; legs?: { steps?: { travelMode?: string }[] }[] }[]
}

/** Kept until the page is closed, so reopening a property does not pay for the same search. */
const searched = new Map<string, TravelTime | null>()

/** The next Tuesday at 07:30 in South Africa, as an ordinary working morning. */
export function nextTuesdayMorning(now = new Date()): Date {
  const date = new Date(now)
  date.setUTCHours(5, 30, 0, 0)
  date.setUTCDate(date.getUTCDate() + ((9 - date.getUTCDay()) % 7))
  if (date <= now) date.setUTCDate(date.getUTCDate() + 7)
  return date
}

/** Null when Google knows no route. Billed once for each pair of places, mode and departure. */
export async function findTravelTime(
  apiKey: string,
  from: string,
  to: string,
  mode: TravelMode,
  departure: Date,
  signal?: AbortSignal,
): Promise<TravelTime | null> {
  const body = JSON.stringify({
    origin: { placeId: from },
    destination: { placeId: to },
    travelMode: mode,
    departureTime: departure.toISOString(),
    // Google refuses a routing preference for public transport.
    ...(mode === 'DRIVE' && { routingPreference: 'TRAFFIC_AWARE' }),
  })
  const known = searched.get(body)
  if (known !== undefined) return known
  const { routes } = await requestGoogle<RoutesResponse>(apiKey, API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-FieldMask': 'routes.duration,routes.legs.steps.travelMode',
    },
    body,
    signal,
  })
  const route = routes?.[0]
  const steps = route?.legs?.flatMap((leg) => leg.steps ?? []) ?? []
  const time = route
    ? {
        minutes: Math.round(Number.parseFloat(route.duration) / 60),
        isWalk: steps.length > 0 && steps.every(({ travelMode }) => travelMode === 'WALK'),
      }
    : null
  searched.set(body, time)
  return time
}

/** Google needs a name or address beside each place ID. */
export function directionsUrl(from: Place, to: { placeId: string; name: string }): string {
  const query = new URLSearchParams({
    api: '1',
    origin: from.address || `${from.latitude},${from.longitude}`,
    origin_place_id: from.placeId,
    destination: to.name,
    destination_place_id: to.placeId,
    travelmode: 'transit',
  })
  return `https://www.google.com/maps/dir/?${query}`
}
