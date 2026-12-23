import { findMunicipality, type Place } from '../shared'

/** What the FindHomes figures share: finding an area's page and reading it. Western Cape only. */
export const SITE = 'https://findhomes.co.za'
/** Links to every area that has a page. The sitemap does too, but browsers may not read it. */
const PROVINCE_PAGE = '/rental-insights/western-cape/900009'
/** Links that look like a town's: the whole province, and a list of the best yields. */
const NOT_TOWNS = new Set(['western-cape', 'best-yields'])

export interface AreaPage {
  /** Without the section, such as "/cape-town/sea-point/11021". */
  path: string
  town: string
  /** Undefined for the page of a whole town. */
  suburb?: string
}

export async function readPage(path: string, signal?: AbortSignal): Promise<string> {
  const response = await fetch(SITE + path, { signal }).catch((error: unknown) => {
    if (signal?.aborted) throw error
    throw new Error('Could not reach FindHomes. Check your connection.')
  })
  if (!response.ok) throw new Error(`FindHomes answered with status ${response.status}`)
  return response.text()
}

/** The areas that a page links to, in one section of the site. */
export function readAreaLinks(html: string, section: 'rental-insights' | 'for-sale'): AreaPage[] {
  const links = html.matchAll(/\/([a-z-]+)(\/([a-z\d-]+)(?:\/([a-z\d-]+))?\/\d+)/g)
  return [...links]
    .filter(([, found, , town = '']) => found === section && !NOT_TOWNS.has(town))
    .map(([, , path = '', town = '', suburb]) => ({ path, town, suburb }))
}

/** Kept until the app is closed. */
let knownPages: AreaPage[] | undefined

async function loadAreaPages(signal?: AbortSignal): Promise<AreaPage[]> {
  if (knownPages) return knownPages
  const html = await readPage(PROVINCE_PAGE, signal)
  const pages = readAreaLinks(html, 'rental-insights')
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
export function choosePage(pages: AreaPage[], address: string): AreaPage | undefined {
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

/** The place's page, or null where FindHomes has none. */
export async function findAreaPage(place: Place, signal?: AbortSignal): Promise<AreaPage | null> {
  // Suburbs such as Observatory and Kensington are also in Johannesburg.
  const municipality = await findMunicipality(place, signal)
  if (!/^(?:CPT|WC)/.test(municipality?.code ?? '')) return null
  return choosePage(await loadAreaPages(signal), place.address) ?? null
}

/** The page's schema.org data of one type. */
export function readData<T extends { '@type': string }>(
  html: string,
  type: T['@type'],
): T | undefined {
  const scripts = html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)
  return [...scripts]
    .map(([, json = '']) => JSON.parse(json) as T)
    .find((data) => data['@type'] === type)
}
