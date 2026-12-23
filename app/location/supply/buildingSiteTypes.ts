import type { Coordinates } from '../shared'

export interface BuildingSite extends Coordinates {
  id: string
  /** Something being built, or land that is empty or was cleared. */
  kind: 'building' | 'land'
  /** Empty for most sites. */
  name: string
  /** What it is, as far as the map says. */
  about: string
  /** When a mapper last changed it, which is not when the building started. */
  editedOn: string
}

export interface BuildingSiteList {
  version: number
  /** Empty until the first download succeeds. */
  checkedOn: string
  /** When the last download failed, if it did. */
  failedOn?: string
  licence: string
  sites: BuildingSite[]
}
