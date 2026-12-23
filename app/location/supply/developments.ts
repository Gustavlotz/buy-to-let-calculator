import { findMunicipality, type Place } from '../shared'
import { findCapeTownPlans } from './capeTownPlans'
import type { Developments, DevelopmentSource } from './developmentTypes'
import { findEkurhuleniTownships } from './ekurhuleniTownships'
import { findJohannesburgDevelopments } from './johannesburg'

/** By the Demarcation Board's code for the municipality. */
const SOURCES = new Map<string, DevelopmentSource>([
  ['CPT', findCapeTownPlans],
  ['EKU', findEkurhuleniTownships],
  ['JHB', findJohannesburgDevelopments],
])

/** New homes near the place, or null where no public source is known. */
export async function findDevelopments(
  place: Place,
  signal?: AbortSignal,
): Promise<Developments | null> {
  const municipality = await findMunicipality(place, signal)
  const source = SOURCES.get(municipality?.code ?? '')
  return source ? source(place, signal) : null
}
