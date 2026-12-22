import { findNearby, type NearbyPlace, type NearbySearch, type Place } from './googlePlaces'

/** Kept until the page is closed, so reopening a property does not pay for the same search. */
const searched = new Map<string, NearbyPlace[]>()

export async function findNearbyOnce(
  apiKey: string,
  place: Place,
  search: NearbySearch,
  signal?: AbortSignal,
): Promise<NearbyPlace[]> {
  const key = JSON.stringify([place.placeId, search])
  const known = searched.get(key)
  if (known) return known
  const places = await findNearby(apiKey, place, search, signal)
  searched.set(key, places)
  return places
}
