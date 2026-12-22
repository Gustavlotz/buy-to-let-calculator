import type { NearbyPlace } from './googlePlaces'

export interface NearbyItem extends Omit<NearbyPlace, 'url'> {
  /** Its page on Google Maps, if it is one place. */
  url?: string
  /** A line below the name. */
  about?: string
  /** Surveyed so long ago that it may have moved or closed. */
  isOldSurvey?: boolean
}

export interface NearbyGroup {
  title: string
  radiusKm: number
  /** Nearest first. */
  items: NearbyItem[]
  /** Google requires a credit next to its results. */
  isFromGoogle?: boolean
}
