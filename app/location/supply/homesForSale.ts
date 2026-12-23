import type { Place } from '../shared'
import {
  choosePage,
  findAreaPage,
  readAreaLinks,
  readData,
  readPage,
  SITE,
  type AreaPage,
} from './findHomes'

/**
 * Only the sentence that sums up each page is read, never the listings: these pages have no open
 * licence. https://findhomes.co.za/llms.txt offers them for citing (checked 2026-12-23).
 */
const KINDS = [
  { name: 'Homes, land and farms', section: 'for-sale' },
  { name: 'Apartments', section: 'apartments-for-sale' },
  { name: 'Houses', section: 'houses-for-sale' },
  { name: 'Townhouses', section: 'townhouses-for-sale' },
] as const
const [EVERYTHING, ...TYPES] = KINDS

export interface SaleSummary {
  name: (typeof KINDS)[number]['name']
  count: number
  /** Asking prices, rounded by FindHomes. Null when nothing is for sale. */
  prices: { lowest: number; median: number; highest: number } | null
}

export interface HomesForSale {
  area: string
  /** Whether the figures are for the whole town. */
  isTown: boolean
  /** Everything first, then each type. */
  summaries: SaleSummary[]
  url: string
}

interface Breadcrumbs {
  '@type': 'BreadcrumbList'
  itemListElement: { name: string }[]
}

const UNITS = { K: 1_000, M: 1_000_000, B: 1_000_000_000 }

/** "R2.1M" becomes 2 100 000. */
function toRand(text: string): number {
  const [, amount, unit] = /^R([\d.]+)([KMB])?$/.exec(text) ?? []
  const factor = unit ? UNITS[unit as keyof typeof UNITS] : 1
  return Math.round(Number(amount) * factor)
}

function readSummary(html: string, name: SaleSummary['name']): SaleSummary {
  const text = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? ''
  if (/^No [a-z]+ for sale in /.test(text)) return { name, count: 0, prices: null }
  const count = /^([\d,]+) [a-z]+ for sale in /.exec(text)?.[1]
  const [, lowest, highest, median] =
    / from (R[\d.]+[KMB]?) to (R[\d.]+[KMB]?) \(median (R[\d.]+[KMB]?)\)/.exec(text) ?? []
  if (!count || !lowest || !highest || !median) {
    throw new Error('FindHomes did not give its sale figures')
  }
  return {
    name,
    count: Number(count.replaceAll(',', '')),
    prices: { lowest: toRand(lowest), median: toRand(median), highest: toRand(highest) },
  }
}

const readSection = (section: string, page: AreaPage, signal?: AbortSignal) =>
  readPage(`/${section}${page.path}`, signal)

/** What is for sale around the place, or null where FindHomes has no figures. */
export async function findHomesForSale(
  place: Place,
  signal?: AbortSignal,
): Promise<HomesForSale | null> {
  let page = await findAreaPage(place, signal)
  if (!page) return null
  let html = await readSection(EVERYTHING.section, page, signal)
  if (!page.suburb) {
    // Some suburbs have homes for sale but no rental page, so the search above misses them.
    const suburb = choosePage(readAreaLinks(html, 'for-sale'), place.address)
    if (suburb?.suburb) {
      page = suburb
      html = await readSection(EVERYTHING.section, page, signal)
    }
  }
  // An area without a page gets a general one, which has no breadcrumbs.
  const area = readData<Breadcrumbs>(html, 'BreadcrumbList')?.itemListElement.at(-1)?.name
  if (!area) return null

  const everything = readSummary(html, EVERYTHING.name)
  const chosen = page
  const types = everything.count
    ? await Promise.all(
        TYPES.map(async ({ name, section }) =>
          readSummary(await readSection(section, chosen, signal), name),
        ),
      )
    : []
  return {
    area,
    isTown: !page.suburb,
    summaries: [everything, ...types],
    url: `${SITE}/${EVERYTHING.section}${page.path}`,
  }
}
