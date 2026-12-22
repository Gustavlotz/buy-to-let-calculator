import type { Polygon } from '../shared/polygon'

/** An official suburb of Cape Town. */
export interface Suburb {
  name: string
  /** Unplanned water alerts in the 12 months before the list's `checkedOn`. */
  alerts: number
  polygons: Polygon[]
}

/** The file that `scripts/update-water.ts` saves. */
export interface WaterList {
  version: number
  checkedOn: string
  suburbs: Suburb[]
}

/** The City's alerts cover all its services, and its water department also logs sewer repairs. */
export const isAboutWater = (alert: { service_area: string; title: string }): boolean =>
  alert.service_area.startsWith('Water') && !/sewer/i.test(alert.title)
