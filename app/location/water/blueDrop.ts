import { findMunicipality, type Coordinates } from '../shared'
import { BLUE_DROP_SCORES } from './blueDropScores'

export interface BlueDrop {
  /** The municipality that is responsible for the water, which can be the district. */
  authority: string
  score: number
  scoreLabel: string
  riskLabel: string
  /** The report's other score for the same municipality, where it contradicts itself. */
  otherScore?: number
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
  const municipality = await findMunicipality(place, signal)
  return municipality && readBlueDrop(municipality.code, municipality.district)
}
