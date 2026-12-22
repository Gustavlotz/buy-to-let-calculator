/** The crimes that matter most to a landlord or tenant, by their name in the source. */
export const CRIMES = [
  { key: 'burglary-residential', label: 'Home burglary' },
  { key: 'robbery-residential', label: 'Home robbery' },
  { key: 'theft-motor-vehicle', label: 'Vehicle theft' },
  { key: 'theft-from-motor-vehicle', label: 'Theft from vehicles' },
  { key: 'carjacking', label: 'Carjacking' },
  { key: 'common-robbery', label: 'Common robbery' },
  { key: 'murder', label: 'Murder' },
] as const

export type CrimeKey = (typeof CRIMES)[number]['key']

export interface CrimeStation {
  name: string
  /** The metro or district municipality. */
  district: string
  /** Null when its coordinates are unknown. */
  position: { latitude: number; longitude: number } | null
  /** Residents of its area in the 2022 census. Null when it has no census area yet. */
  population: number | null
  /** One count for each of the list's years. Null where there is no figure. */
  counts: Record<CrimeKey, (number | null)[]>
}

/** `scripts/update-crime.ts` saves this file and the one below. */
export interface CrimeList {
  version: number
  checkedOn: string
  /** The calendar year in which each police year starts, oldest first. 2025 is April 2025 to March 2026. */
  years: number[]
  stations: CrimeStation[]
}

/** Longitude, then latitude. */
export type Position = [number, number]
/** The outline, then any holes. */
export type Polygon = Position[][]

export interface PoliceAreas {
  version: number
  areas: { station: string; polygons: Polygon[] }[]
}
