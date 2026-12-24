import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findMunicipality, findNearbyOnce, type Place } from '../shared'

vi.mock(import('../shared'), async (original) => ({
  ...(await original()),
  findMunicipality: vi.fn<typeof findMunicipality>(),
  findNearbyOnce: vi.fn<typeof findNearbyOnce>(),
}))
const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)

const SITE = 'https://findhomes.co.za'
const PROVINCE = `${SITE}/rental-insights/western-cape/900009`
const MOWBRAY = `${SITE}/rental-insights/cape-town/mowbray/8677`
const place: Place = {
  placeId: 'home',
  address: '1 Main Rd, Mowbray, Cape Town, 7700, South Africa',
  latitude: -33.9,
  longitude: 18.5,
}
const index = [
  '/rental-insights/western-cape/900009',
  '/rental-insights/best-yields/cape-town/432',
  '/rental-insights/best-yields/western-cape/900009',
  '/rental-insights/gordons-bay/395',
  '/rental-insights/cape-town/waterfront/9169',
  '/rental-insights/cape-town/432',
  '/rental-insights/cape-town/mowbray/8677',
  '/rental-insights/blouberg/658',
  '/rental-insights/blouberg/table-view/11589',
  '/rental-insights/parow/436',
  '/rental-insights/parow/avondale/8169',
  '/rental-insights/paarl/344',
  '/rental-insights/hermanus/400',
  '/rental-insights/hermanus/central/1',
  '/rental-insights/paarl/central/2',
]
  .map((path) => `<a href="${path}">x</a>`)
  .join('')
const script = (data: object) =>
  `<script type="application/ld+json">${JSON.stringify(data)}</script>`
const page = (days: number | null = 36, listings = 63, text = 'Homes take about 18 days to let') =>
  script({ '@type': 'BreadcrumbList' }) +
  script({
    '@type': 'Dataset',
    dateModified: '2026-12-23T04:45:00Z',
    spatialCoverage: { name: 'Mowbray, Western Cape, South Africa' },
    variableMeasured: [
      { name: 'Active rental listings', value: listings },
      { name: 'Median days on market', value: days },
    ],
  }) +
  `<p>${text}, and 1 in 4 has cut its price.</p>`

/** Loaded afresh, because it keeps the list of pages. */
const load = async () => {
  vi.resetModules()
  return import('./lettingSpeed')
}
const serve = (areaPage: string, provincePage = index) => {
  fetchMock.mockImplementation((url) =>
    Promise.resolve(new Response(url === PROVINCE ? provincePage : areaPage)),
  )
}

describe('findLettingSpeed', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.mocked(findMunicipality).mockReset().mockResolvedValue({ code: 'CPT', district: 'CPT' })
    serve(page())
  })

  it("reads the figures of the address's suburb, and the list of pages once", async () => {
    const { findLettingSpeed } = await load()
    const expected = {
      area: 'Mowbray',
      isTown: false,
      daysToLet: 18,
      daysAdvertised: 36,
      listings: 63,
      updatedOn: '2026-12-23',
      url: MOWBRAY,
    }
    await expect(findLettingSpeed(place)).resolves.toEqual(expected)
    await expect(findLettingSpeed(place)).resolves.toEqual(expected)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([PROVINCE, MOWBRAY, MOWBRAY])
  })
  it.each([{ code: 'JHB', district: 'JHB' }, null])(
    'asks nothing of FindHomes outside the Western Cape',
    async (municipality) => {
      vi.mocked(findMunicipality).mockResolvedValue(municipality)
      const { findLettingSpeed } = await load()
      await expect(findLettingSpeed(place)).resolves.toBeNull()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )
  it('has no figures without a page or listings', async () => {
    vi.mocked(findMunicipality).mockResolvedValue({ code: 'WC051', district: 'DC5' })
    const { findLettingSpeed } = await load()
    await expect(findLettingSpeed({ ...place, address: 'Laingsburg' })).resolves.toBeNull()
    serve(page(null))
    await expect(findLettingSpeed(place)).resolves.toBeNull()
    serve(page(0, 0))
    await expect(findLettingSpeed(place)).resolves.toBeNull()
  })
  it('does without the sentence on days to let', async () => {
    serve(page(36, 63, 'Homes let fast'))
    const { findLettingSpeed } = await load()
    await expect(findLettingSpeed(place)).resolves.toMatchObject({ daysToLet: null })
  })
  it.each([
    ['the suburb, not the province', 'Mowbray, Cape Town, Western Cape', 'cape-town/mowbray/8677'],
    ['no page for only a province', 'Laingsburg, Western Cape', undefined],
    [
      'a suburb that FindHomes puts in another town',
      'Table View, Cape Town',
      'blouberg/table-view/11589',
    ],
    ['the town, not a suburb of the same name elsewhere', 'Avondale, Paarl', 'paarl/344'],
    ['the suburb in the right town', 'Central, Paarl', 'paarl/central/2'],
    ['a town within the metro before Cape Town', 'Panorama, Parow, Cape Town', 'parow/436'],
    ['Cape Town for an unknown suburb', 'Nowhere, Cape Town', 'cape-town/432'],
    ['a name with an apostrophe', "Gordon's Bay, Cape Town", 'gordons-bay/395'],
    ['the Waterfront', 'V&A Waterfront, Cape Town', 'cape-town/waterfront/9169'],
  ])('picks %s', async (_, address, expected) => {
    const { findLettingSpeed } = await load()
    const speed = await findLettingSpeed({ ...place, address })
    expect(speed?.url).toBe(expected && `${SITE}/rental-insights/${expected}`)
  })
  it('explains each failure', async () => {
    const { findLettingSpeed } = await load()
    serve(page(), '<p>Moved</p>')
    await expect(findLettingSpeed(place)).rejects.toThrow('did not list its suburbs')
    serve('<p>Moved</p>')
    await expect(findLettingSpeed(place)).rejects.toThrow('did not give its figures')
    fetchMock.mockResolvedValue(new Response('', { status: 503 }))
    await expect(findLettingSpeed(place)).rejects.toThrow('status 503')
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(findLettingSpeed(place)).rejects.toThrow('Could not reach FindHomes')
    await expect(findLettingSpeed(place, AbortSignal.abort())).rejects.toThrow('Failed to fetch')
  })
})

describe('findSaleLink', () => {
  beforeEach(() => {
    vi.mocked(findMunicipality).mockReset().mockResolvedValue({ code: 'CPT', district: 'CPT' })
    fetchMock.mockReset()
    serve(page())
  })
  const find = async (address: string) => {
    vi.resetModules()
    const { findSaleLink } = await import('./saleLink')
    return findSaleLink({ ...place, address })
  }

  it.each([
    ['Mowbray, Cape Town', { isTown: false, url: `${SITE}/for-sale/cape-town/mowbray/8677` }],
    ['Nowhere, Paarl', { isTown: true, url: `${SITE}/for-sale/paarl/344` }],
    ['Laingsburg', null],
  ])('links to the sale page for %s without reading it', async (address, expected) => {
    await expect(find(address)).resolves.toEqual(expected)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([PROVINCE])
  })
})

describe('findLettingAgents', () => {
  it('asks Google for estate agents nearby', async () => {
    vi.mocked(findNearbyOnce).mockResolvedValue([])
    const { findLettingAgents } = await import('./lettingAgents')
    await expect(findLettingAgents('key', place)).resolves.toMatchObject({
      title: 'Letting agents',
      items: [],
      isFromGoogle: true,
    })
    expect(vi.mocked(findNearbyOnce).mock.calls[0]?.[2]).toMatchObject({
      includedPrimaryTypes: ['real_estate_agency'],
    })
  })
})
