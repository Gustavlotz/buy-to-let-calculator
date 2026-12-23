import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findMunicipality, type Place } from '../shared'

vi.mock(import('../shared'), async (original) => ({
  ...(await original()),
  findMunicipality: vi.fn<typeof findMunicipality>(),
}))
const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)

const SITE = 'https://findhomes.co.za'
const PROVINCE = `${SITE}/rental-insights/western-cape/900009`
const MOWBRAY = '/cape-town/mowbray/8677'
const CAPE_TOWN = '/cape-town/432'
const place: Place = {
  placeId: 'home',
  address: '1 Main Rd, Mowbray, Cape Town, 7700, South Africa',
  latitude: -33.9,
  longitude: 18.5,
}
const index = [CAPE_TOWN, MOWBRAY].map((path) => `<a href="/rental-insights${path}">x</a>`).join('')
const page = (summary: string, area = 'Mowbray', links = '') => {
  const crumbs = { '@type': 'BreadcrumbList', itemListElement: [{ name: 'Home' }, { name: area }] }
  return (
    `<meta name="description" content="${summary} Browse photos on FindHomes."/>${links}` +
    `<script type="application/ld+json">${JSON.stringify(crumbs)}</script>`
  )
}
const GENERAL_PAGE = '<meta name="description" content="Find the home of your dreams"/>'
const PAGES: Record<string, string> = {
  [PROVINCE]: index,
  [`${SITE}/for-sale${MOWBRAY}`]: page(
    '13 properties for sale in Mowbray, Cape Town from R950.5K to R7.8M (median R1.5M).',
  ),
  [`${SITE}/apartments-for-sale${MOWBRAY}`]: page(
    '1 apartment for sale in Mowbray, Cape Town from R1.0M to R1.0M (median R1.0M).',
  ),
  [`${SITE}/houses-for-sale${MOWBRAY}`]: page(
    '1,012 houses for sale in Mowbray, Cape Town from R3 to R1.1B (median R5.5M).',
  ),
  [`${SITE}/townhouses-for-sale${MOWBRAY}`]: page(
    'No townhouses for sale in Mowbray, Cape Town right now.',
  ),
}
const serve = (changes: Record<string, string> = {}) => {
  const pages = { ...PAGES, ...changes }
  fetchMock.mockImplementation((url) =>
    Promise.resolve(new Response(pages[url as string] ?? GENERAL_PAGE)),
  )
}
/** Loaded afresh, because it keeps the list of pages. */
const find = async (address = place.address) => {
  vi.resetModules()
  const { findHomesForSale } = await import('./homesForSale')
  return findHomesForSale({ ...place, address })
}

describe('findHomesForSale', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.mocked(findMunicipality).mockReset().mockResolvedValue({ code: 'CPT', district: 'CPT' })
    serve()
  })

  it('reads the totals of the suburb and of each type', async () => {
    await expect(find()).resolves.toEqual({
      area: 'Mowbray',
      isTown: false,
      summaries: [
        {
          name: 'Homes, land and farms',
          count: 13,
          prices: { lowest: 950_500, median: 1_500_000, highest: 7_800_000 },
        },
        {
          name: 'Apartments',
          count: 1,
          prices: { lowest: 1_000_000, median: 1_000_000, highest: 1_000_000 },
        },
        {
          name: 'Houses',
          count: 1012,
          prices: { lowest: 3, median: 5_500_000, highest: 1_100_000_000 },
        },
        { name: 'Townhouses', count: 0, prices: null },
      ],
      url: `${SITE}/for-sale${MOWBRAY}`,
    })
  })
  it('asks nothing of FindHomes outside the Western Cape', async () => {
    vi.mocked(findMunicipality).mockResolvedValue({ code: 'JHB', district: 'JHB' })
    await expect(find()).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('does not ask for each type when nothing is for sale', async () => {
    serve({ [`${SITE}/for-sale${MOWBRAY}`]: page('No properties for sale in Mowbray right now.') })
    await expect(find()).resolves.toMatchObject({ summaries: [{ count: 0, prices: null }] })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it("finds a suburb without a rental page through its town's page", async () => {
    const summary = '2 properties for sale in Pinelands from R1.0M to R2.0M (median R1.5M).'
    const town = page(summary, 'Cape Town', '<a href="/for-sale/cape-town/pinelands/5">x</a>')
    const pinelands = Object.fromEntries(
      ['for-sale', 'apartments-for-sale', 'houses-for-sale', 'townhouses-for-sale'].map(
        (section) => [`${SITE}/${section}/cape-town/pinelands/5`, page(summary, 'Pinelands')],
      ),
    )
    serve({ [`${SITE}/for-sale${CAPE_TOWN}`]: town, ...pinelands })
    await expect(find('Pinelands, Cape Town')).resolves.toMatchObject({
      area: 'Pinelands',
      isTown: false,
      url: `${SITE}/for-sale/cape-town/pinelands/5`,
    })
  })
  it("gives the town's figures when the suburb is unknown", async () => {
    const summary = 'No properties for sale in Cape Town right now.'
    serve({ [`${SITE}/for-sale${CAPE_TOWN}`]: page(summary, 'Cape Town') })
    await expect(find('Nowhere, Cape Town')).resolves.toMatchObject({
      area: 'Cape Town',
      isTown: true,
    })
  })
  it('has no figures where FindHomes has no page', async () => {
    await expect(find('Laingsburg')).resolves.toBeNull()
    serve({ [`${SITE}/for-sale${MOWBRAY}`]: GENERAL_PAGE })
    await expect(find()).resolves.toBeNull()
  })
  it('says when the sentence with the figures has changed', async () => {
    serve({ [`${SITE}/for-sale${MOWBRAY}`]: page('Many homes for sale in Mowbray.') })
    await expect(find()).rejects.toThrow('did not give its sale figures')
  })
})
