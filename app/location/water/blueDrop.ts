import type { Coordinates } from '../shared'
import { BLUE_DROP_SCORES } from './blueDropScores'

const URL_OF_MUNICIPALITIES =
  'https://services7.arcgis.com/oeoyTUJC8HEeYsRB/arcgis/rest/services/MDB_L_ocal_Municipalities_2026/FeatureServer/0/query'

export interface BlueDrop {
  /** The municipality that is responsible for the water, which can be the district. */
  authority: string
  score: number
  scoreLabel: string
  riskLabel: string
  /** The report's other score for the same municipality, where it contradicts itself. */
  otherScore?: number
}

interface Answer {
  features?: { attributes: { CAT_B: string; DISTRICT: string } }[]
}

/** The report's categories, each with the lowest score in it. */
const SCORE_LABELS = [
  [95, 'excellent'],
  [80, 'good'],
  [50, 'average'],
  [31, 'poor'],
  [0, 'critical'],
] as const
const RISK_LABELS = [
  [90, 'critical'],
  [70, 'high'],
  [50, 'medium'],
  [0, 'low'],
] as const
const labelOf = (labels: readonly (readonly [number, string])[], value: number) =>
  labels.find(([from]) => value >= from)?.[1] ?? ''

/** A municipality without a score of its own gets its water from the district. */
export function readBlueDrop(municipality: string, district: string): BlueDrop | null {
  const row = BLUE_DROP_SCORES[municipality] ?? BLUE_DROP_SCORES[district]
  if (!row) return null
  const [authority, score, risk, otherScore] = row
  return {
    authority,
    score,
    scoreLabel: labelOf(SCORE_LABELS, score),
    riskLabel: labelOf(RISK_LABELS, risk),
    otherScore,
  }
}

/** The score for the place's municipality, or null outside South Africa. */
export async function findBlueDrop(
  place: Coordinates,
  signal?: AbortSignal,
): Promise<BlueDrop | null> {
  const query = new URLSearchParams({
    geometry: `${place.longitude},${place.latitude}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: 'CAT_B,DISTRICT',
    returnGeometry: 'false',
    f: 'json',
  })
  const response = await fetch(`${URL_OF_MUNICIPALITIES}?${query}`, { signal }).catch(
    (error: unknown) => {
      if (signal?.aborted) throw error
      throw new Error('Could not reach the map of municipalities. Check your connection.')
    },
  )
  // The server reports its errors with status 200 and no features.
  const { features } = response.ok ? ((await response.json()) as Answer) : {}
  if (!features) throw new Error('The map of municipalities did not answer the search')
  const [found] = features
  return found ? readBlueDrop(found.attributes.CAT_B, found.attributes.DISTRICT) : null
}
