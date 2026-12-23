import { findNearbyOnce, type NearbyGroup, type Place } from '../shared'

const AGENT_RADIUS_KM = 5

/** Google has one type for all estate agents, so some of them may only sell. */
export async function findLettingAgents(
  apiKey: string,
  place: Place,
  signal?: AbortSignal,
): Promise<NearbyGroup> {
  const items = await findNearbyOnce(
    apiKey,
    place,
    {
      includedPrimaryTypes: ['real_estate_agency'],
      rankPreference: 'POPULARITY',
      radiusKm: AGENT_RADIUS_KM,
      limit: 10,
    },
    signal,
  )
  return { title: 'Letting agents', radiusKm: AGENT_RADIUS_KM, items, isFromGoogle: true }
}
