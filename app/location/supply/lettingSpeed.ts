import { findMunicipality, type Place } from '../shared'

/**
 * FindHomes puts each area's figures in its page as a schema.org dataset under CC BY 4.0.
 * https://findhomes.co.za/rental-insights/methodology (checked 2026-12-23)
 */
const SITE = 'https://findhomes.co.za'
/** Links to every area that has a page. The sitemap does too, but browsers may not read it. */
const PROVINCE_PAGE = '/rental-insights/western-cape/900009'
/** Links that look like a town's: the whole province, and a list of the best yields. */
const NOT_TOWNS = new Set(['western-cape', 'best-yields'])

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

interface AreaPage {
  path: string
  town: string
  /** Undefined for the page of a whole town. */
  suburb?: string
}

interface Dataset {
  '@type': string
  dateModified: string
  spatialCoverage: { name: string }
  variableMeasured: { name: string; value: number | null }[]
}

async function readPage(path: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch(SITE + path, { signal }).catch((error: unknown) => {
    if (signal?.aborted) throw error
    throw new Error('Could not reach FindHomes. Check your connection.')
  })
  if (!response.ok) throw new Error(`FindHomes answered with status ${response.status}`)
  return response.text()
}

/** Kept until the app is closed. */
let knownPages: AreaPage[] | undefined

async function loadAreaPages(signal?: AbortSignal): Promise<AreaPage[]> {
  if (knownPages) return knownPages
  const html = await readPage(PROVINCE_PAGE, signal)
  const links = html.matchAll(/\/rental-insights\/([a-z\d-]+)(?:\/([a-z\d-]+))?\/\d+/g)
  const pages = [...links]
    .map(([path, town = '', suburb]) => ({ path, town, suburb }))
    .filter(({ town }) => !NOT_TOWNS.has(town))
  if (!pages.some(({ suburb }) => suburb)) throw new Error('FindHomes did not list its suburbs')
  knownPages = pages
  return pages
}

const toSlug = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/['’]/g, '')
    .replaceAll(/[^a-z\d]+/g, ' ')
    .trim()
    .replaceAll(' ', '-')
    // Google says V&A Waterfront.
    .replace(/^v-(?:and-)?a-waterfront$/, 'waterfront')

/** The page of the address's suburb, or else of its town. */
function choosePage(pages: AreaPage[], address: string): AreaPage | undefined {
  const parts = new Set(address.split(',').map((part) => toSlug(part)))
  const towns = pages.filter(({ town, suburb }) => !suburb && parts.has(town))
  // Addresses say Cape Town for the whole metro, where FindHomes has towns such as Blouberg.
  const ownTowns = towns.filter(({ town }) => town !== 'cape-town').map(({ town }) => town)
  const suburbs = pages.filter(
    ({ town, suburb }) =>
      suburb && parts.has(suburb) && (!ownTowns.length || ownTowns.includes(town)),
  )
  return (
    suburbs.find(({ town }) => parts.has(town)) ??
    suburbs[0] ??
    towns.find(({ town }) => ownTowns.includes(town)) ??
    towns[0]
  )
}

function readDataset(html: string): Dataset | undefined {
  const scripts = html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)
  return [...scripts]
    .map(([, json = '']) => JSON.parse(json) as Dataset)
    .find((data) => data['@type'] === 'Dataset')
}

/** How fast homes let around the place, or null where FindHomes has no figures. */
export async function findLettingSpeed(
  place: Place,
  signal?: AbortSignal,
): Promise<LettingSpeed | null> {
  // Suburbs such as Observatory and Kensington are also in Johannesburg.
  const municipality = await findMunicipality(place, signal)
  if (!/^(?:CPT|WC)/.test(municipality?.code ?? '')) return null
  const page = choosePage(await loadAreaPages(signal), place.address)
  if (!page) return null

  const html = await readPage(page.path, signal)
  const dataset = readDataset(html)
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
    url: SITE + page.path,
  }
}
