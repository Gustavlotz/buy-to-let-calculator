import type { Place } from '../shared'

export interface Development {
  id: string
  name: string
  /** What is being built or the zoning, in the source's own words. May be empty. */
  detail: string
  /** Null when the source does not say. */
  homes: number | null
  /** How many of the homes are in blocks of flats. */
  flats: number
  /** How far it is, such as "approved". Is followed by the date if there is one. */
  stage: string
  /** Null when the source has no dates. */
  date: string | null
  /** An estimate of when it is finished. Null when there is nothing to base it on. */
  expected: { from: string; to: string } | null
}

export interface Developments {
  /** Where the search looked, such as "RONDEBOSCH and 6 suburbs within 1 km". */
  area: string
  planned: Development[]
  /** Null when the source does not say what is being built. */
  building: Development[] | null
  /** Homes completed recently. Null when the source does not say. */
  finished: Development[] | null
  /** When the source last changed, if it says. */
  updatedOn: string | null
  caveat: string
  sources: { name: string; url: string }[]
}

/** One city's data. To add a city, write one of these and list it in `developments.ts`. */
export type DevelopmentSource = (place: Place, signal?: AbortSignal) => Promise<Developments>
