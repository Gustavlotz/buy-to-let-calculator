import type { Place } from '../shared'
import { findAreaPage, SITE } from './findHomes'

export interface SaleLink {
  /** Whether the page is for the whole town. */
  isTown: boolean
  url: string
}

/**
 * FindHomes' page of what is for sale around the place, or null where it has none. Only a link,
 * because its sale pages, unlike its rental ones, do not let a browser read them from another site
 * (checked 2026-12-24).
 */
export async function findSaleLink(place: Place, signal?: AbortSignal): Promise<SaleLink | null> {
  const page = await findAreaPage(place, signal)
  return page && { isTown: !page.suburb, url: `${SITE}/for-sale${page.path}` }
}
