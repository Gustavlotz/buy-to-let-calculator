import { errorText } from '../format'

/**
 * Google Places API (New), called straight from the browser.
 * https://developers.google.com/maps/documentation/places/web-service (checked 2026-12-22)
 *
 * Google's terms allow storing place IDs, but not addresses, and coordinates only for 30 days.
 * So save the ID and fetch the rest with `getPlace`.
 */
const API = 'https://places.googleapis.com/v1'

export interface PlaceSuggestion {
  placeId: string
  /** Street address or place name. */
  title: string
  /** Suburb, city and so on; may be empty. */
  detail: string
}

export interface Place {
  placeId: string
  address: string
  latitude: number
  longitude: number
}

type RequestOptions = Omit<RequestInit, 'headers'> & { headers: Record<string, string> }

async function request<T>(apiKey: string, path: string, init: RequestOptions): Promise<T> {
  const response = await fetch(`${API}/${path}`, {
    ...init,
    headers: { 'X-Goog-Api-Key': apiKey, ...init.headers },
  })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const failure = body as { error?: { message?: string } } | null
    throw new Error(
      failure?.error?.message ?? `Google Places answered with status ${response.status}`,
    )
  }
  return body as T
}

/** A failed lookup in words the user can act on. */
export function describeProblem(error: unknown): string {
  if (error instanceof TypeError) return 'Could not reach Google. Check your connection.'
  return `Google Places: ${errorText(error)}`
}

interface AutocompleteResponse {
  suggestions?: {
    placePrediction?: {
      placeId: string
      text: { text: string }
      structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } }
    }
  }[]
}

/**
 * South African places matching `input`. Send the same `sessionToken` while the user types and
 * then to `getPlace`, so that Google bills them as one session.
 */
export async function suggestPlaces(
  apiKey: string,
  input: string,
  sessionToken: string,
  signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
  const { suggestions = [] } = await request<AutocompleteResponse>(apiKey, 'places:autocomplete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input, sessionToken, includedRegionCodes: ['za'], languageCode: 'en' }),
    signal,
  })
  return suggestions.flatMap(({ placePrediction: place }) =>
    place
      ? [
          {
            placeId: place.placeId,
            title: place.structuredFormat?.mainText?.text ?? place.text.text,
            detail: place.structuredFormat?.secondaryText?.text ?? '',
          },
        ]
      : [],
  )
}

interface DetailsResponse {
  id: string
  formattedAddress?: string
  location: { latitude: number; longitude: number }
}

/** Extra fields go in the field mask; some move the call to a dearer price tier. */
export async function getPlace(
  apiKey: string,
  placeId: string,
  sessionToken?: string,
  signal?: AbortSignal,
): Promise<Place> {
  const query = new URLSearchParams({ languageCode: 'en' })
  if (sessionToken) query.set('sessionToken', sessionToken)
  const place = await request<DetailsResponse>(
    apiKey,
    `places/${encodeURIComponent(placeId)}?${query}`,
    {
      headers: { 'X-Goog-FieldMask': 'id,formattedAddress,location' },
      signal,
    },
  )
  return { placeId: place.id, address: place.formattedAddress ?? '', ...place.location }
}

export interface NearbyPlace {
  placeId: string
  name: string
  /** Its page on Google Maps. */
  url: string
  /** In a straight line, so the route by road is longer. */
  distanceKm: number
}

/** Types: https://developers.google.com/maps/documentation/places/web-service/place-types */
export interface NearbySearch {
  /** Matches any of a place's types. */
  includedTypes?: string[]
  /** Matches only a place's main type. */
  includedPrimaryTypes?: string[]
  excludedTypes?: string[]
  /** Which places to pick when there are more than `limit`. */
  rankPreference: 'DISTANCE' | 'POPULARITY'
  radiusKm: number
  limit: number
}

type Coordinates = Pick<Place, 'latitude' | 'longitude'>

const EARTH_RADIUS_KM = 6371

export function distanceKm(from: Coordinates, to: Coordinates): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180
  const haversine =
    Math.sin(radians(to.latitude - from.latitude) / 2) ** 2 +
    Math.cos(radians(from.latitude)) *
      Math.cos(radians(to.latitude)) *
      Math.sin(radians(to.longitude - from.longitude) / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(haversine))
}

interface NearbyResponse {
  places?: {
    id: string
    displayName?: { text: string }
    location: Coordinates
    googleMapsUri: string
    businessStatus?: string
  }[]
}

/** Open places around a point, listed nearest first. Google gives at most 20. Each call is billed. */
export async function findNearby(
  apiKey: string,
  { latitude, longitude }: Coordinates,
  { radiusKm, limit, ...query }: NearbySearch,
  signal?: AbortSignal,
): Promise<NearbyPlace[]> {
  const center = { latitude, longitude }
  const { places = [] } = await request<NearbyResponse>(apiKey, 'places:searchNearby', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-FieldMask':
        'places.id,places.displayName,places.location,places.googleMapsUri,places.businessStatus',
    },
    body: JSON.stringify({
      ...query,
      languageCode: 'en',
      locationRestriction: { circle: { center, radius: radiusKm * 1000 } },
    }),
    signal,
  })
  return places
    .filter(({ businessStatus = 'OPERATIONAL' }) => businessStatus === 'OPERATIONAL')
    .slice(0, limit)
    .map((place) => ({
      placeId: place.id,
      name: place.displayName?.text ?? 'Unnamed',
      url: place.googleMapsUri,
      distanceKm: distanceKm(center, place.location),
    }))
    .toSorted((a, b) => a.distanceKm - b.distanceKm)
}

export function mapsUrl({ placeId, address, latitude, longitude }: Place): string {
  const query = new URLSearchParams({
    api: '1',
    query: address || `${latitude},${longitude}`,
    query_place_id: placeId,
  })
  return `https://www.google.com/maps/search/?${query}`
}
