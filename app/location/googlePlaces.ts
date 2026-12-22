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

async function request<T>(apiKey: string, path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${API}/${path}`, {
    ...init,
    headers: { 'X-Goog-Api-Key': apiKey, ...init.headers },
  })
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(body?.error?.message ?? `Google Places answered with status ${response.status}`)
  }
  return body as T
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
  const place = await request<DetailsResponse>(apiKey, `places/${encodeURIComponent(placeId)}?${query}`, {
    headers: { 'X-Goog-FieldMask': 'id,formattedAddress,location' },
    signal,
  })
  return { placeId: place.id, address: place.formattedAddress ?? '', ...place.location }
}

export function mapsUrl({ placeId, address, latitude, longitude }: Place): string {
  const query = new URLSearchParams({
    api: '1',
    query: address || `${latitude},${longitude}`,
    query_place_id: placeId,
  })
  return `https://www.google.com/maps/search/?${query}`
}
