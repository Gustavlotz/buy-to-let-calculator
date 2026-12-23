import type { Place } from '../shared'
import { findAreaPage, readData, readPage, SITE } from './findHomes'

/**
 * FindHomes puts each area's figures in its page as a schema.org dataset under CC BY 4.0.
 * https://findhomes.co.za/rental-insights/methodology (checked 2026-12-23)
 */
export interface LettingSpeed {
  /** Such as "Sea Point", or the town when the suburb has no page. */
  area: string
  /** Whether the figures are for the whole town. */
  isTown: boolean
  /** How long homes take to let, if the page says. */
  daysToLet: number | null
  /** The median age of the listings that are live now. */
  daysAdvertised: number
  listings: number
  updatedOn: string
  url: string
}

interface Dataset {
  '@type': string
  dateModified: string
  spatialCoverage: { name: string }
  variableMeasured: { name: string; value: number | null }[]
}

/** How fast homes let around the place, or null where FindHomes has no figures. */
export async function findLettingSpeed(
  place: Place,
  signal?: AbortSignal,
): Promise<LettingSpeed | null> {
  const page = await findAreaPage(place, signal)
  if (!page) return null

  const path = `/rental-insights${page.path}`
  const html = await readPage(path, signal)
  const dataset = readData<Dataset>(html, 'Dataset')
  if (!dataset) throw new Error('FindHomes did not give its figures')
  const measured = (name: string) =>
    dataset.variableMeasured.find((variable) => variable.name === name)?.value ?? null
  const daysAdvertised = measured('Median days on market')
  const listings = measured('Active rental listings')
  if (daysAdvertised === null || !listings) return null
  const daysToLet = /Homes take about (\d+) days? to let/.exec(html)?.[1]
  return {
    area: dataset.spatialCoverage.name.replace(/, Western Cape.*/, ''),
    isTown: !page.suburb,
    daysToLet: daysToLet ? Number(daysToLet) : null,
    daysAdvertised,
    listings,
    updatedOn: dataset.dateModified.slice(0, 10),
    url: SITE + path,
  }
}
