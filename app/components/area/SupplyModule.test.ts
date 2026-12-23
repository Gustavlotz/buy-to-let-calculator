// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../location/shared'
import {
  findBuildingSites,
  findDevelopments,
  findHomesForSale,
  findLettingAgents,
  findLettingSpeed,
  findSatelliteViews,
  findVacantLand,
  type Development,
  type Developments,
  type HomesForSale,
  type LettingSpeed,
  type VacantLand,
} from '../../location/supply'
import { emptyProperty } from '../../model/document'
import SupplyModule from './SupplyModule.vue'

vi.mock(import('../../location/supply'), async (original) => ({
  ...(await original()),
  findBuildingSites: vi.fn<typeof findBuildingSites>(),
  findSatelliteViews: vi.fn<typeof findSatelliteViews>(),
  findVacantLand: vi.fn<typeof findVacantLand>(),
  findDevelopments: vi.fn<typeof findDevelopments>(),
  findHomesForSale: vi.fn<typeof findHomesForSale>(),
  findLettingAgents: vi.fn<typeof findLettingAgents>(),
  findLettingSpeed: vi.fn<typeof findLettingSpeed>(),
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: 'key' } }))

const place: Place = { placeId: 'home', address: '1 Main Rd', latitude: -34, longitude: 18.4 }
const flats: Development = {
  id: '1',
  name: 'ERF 1 MOWBRAY',
  detail: 'NEW FLATS',
  homes: 1200,
  flats: 1200,
  stage: 'approved',
  date: '2026-06-09',
  expected: { from: '2027-02-09', to: '2028-06-09' },
}
const developments: Developments = {
  area: 'MOWBRAY and 2 suburbs within 1 km',
  planned: [flats],
  building: [],
  finished: [],
  updatedOn: '2026-09-01',
  caveat: 'Some may be finished.',
  sources: [{ name: 'The City', url: 'https://city.test' }],
}
const agents = {
  title: 'Letting agents',
  radiusKm: 5,
  items: [{ placeId: 'a', name: 'Mowbray Lettings', url: 'https://maps.test', distanceKm: 0.4 }],
  isFromGoogle: true,
}
const speed: LettingSpeed = {
  area: 'Mowbray',
  isTown: false,
  daysToLet: 18,
  daysAdvertised: 36,
  listings: 63,
  updatedOn: '2026-12-23',
  url: 'https://findhomes.test/mowbray',
}
const homes: HomesForSale = {
  area: 'Mowbray',
  isTown: false,
  summaries: [
    {
      name: 'Homes, land and farms',
      count: 1013,
      prices: { lowest: 950_000, median: 1_500_000, highest: 7_800_000 },
    },
    { name: 'Townhouses', count: 0, prices: null },
  ],
  url: 'https://findhomes.test/for-sale/mowbray',
}
const sites = [
  {
    title: 'Mapped as being built',
    radiusKm: 1,
    items: [{ placeId: 'way/1', name: 'The Modern', url: 'https://maps.test', distanceKm: 0.2 }],
  },
]
const land: VacantLand = {
  radiusKm: 1,
  groups: [
    { use: 'Mixed Use', count: 2, hectares: 40.4 },
    { use: 'Commercial', count: 1, hectares: 0.3 },
  ],
  caveat: 'Some may be built on.',
  source: { name: 'The land list', url: 'https://land.test' },
}
const views = {
  latest: { day: '2026-12-15', url: 'https://photos.test/new.png' },
  yearAgo: { day: '2025-12-15', url: 'https://photos.test/old.png' },
}
const plainText = (wrapper: { text: () => string }) => wrapper.text().replaceAll(/\s+/g, ' ')
const checks = emptyProperty().supplyChecks
const mountModule = async (changes: object = {}) => {
  const wrapper = mount(SupplyModule, {
    props: { place, notes: '', area: 'Mowbray', checks, ...changes },
  })
  await flushPromises()
  return wrapper
}

describe('SupplyModule', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-23T10:00:00Z'), toFake: ['Date'] })
    vi.mocked(findBuildingSites).mockReset().mockResolvedValue(sites)
    vi.mocked(findVacantLand).mockReset().mockResolvedValue(land)
    vi.mocked(findSatelliteViews).mockReset().mockResolvedValue(views)
    vi.mocked(findDevelopments).mockReset().mockResolvedValue(developments)
    vi.mocked(findHomesForSale).mockReset().mockResolvedValue(homes)
    vi.mocked(findLettingSpeed).mockReset().mockResolvedValue(speed)
    vi.mocked(findLettingAgents).mockReset().mockResolvedValue(agents)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps notes and counts without a location', async () => {
    const wrapper = await mountModule({ place: null, area: '' })
    expect(findDevelopments).not.toHaveBeenCalled()
    expect(findBuildingSites).not.toHaveBeenCalled()
    expect(findVacantLand).not.toHaveBeenCalled()
    expect(findSatelliteViews).not.toHaveBeenCalled()
    expect(findHomesForSale).not.toHaveBeenCalled()
    expect(findLettingSpeed).not.toHaveBeenCalled()
    expect(findLettingAgents).not.toHaveBeenCalled()
    expect(wrapper.findAll('a')).toHaveLength(0)
    expect(wrapper.findAll('.badge')).toHaveLength(0)
    await wrapper.get('textarea').setValue('Two new blocks next door')
    expect(wrapper.emitted('update:notes')).toEqual([['Two new blocks next door']])
  })
  it('saves a count with the day it was made, and clears both', async () => {
    const wrapper = await mountModule()
    const field = wrapper.get('input')
    await field.setValue('12')
    await field.setValue('')
    expect(wrapper.emitted('update:checks')).toEqual([
      [{ ...checks, toLet: { value: 12, checkedOn: '2026-12-23' } }],
      [{ ...checks, toLet: { value: null, checkedOn: '' } }],
    ])
  })
  it('asks for a new look after 30 days', async () => {
    const at = (checkedOn: string) =>
      mountModule({ checks: { ...checks, toLet: { value: 12, checkedOn } } })
    expect((await at('2026-11-23')).find('.link').exists()).toBe(false)
    const wrapper = await at('2026-11-22')
    expect(wrapper.text()).toContain('Checked by hand on 22 Nov 2026')
    await wrapper.get('.link').trigger('click')
    expect(wrapper.emitted('update:checks')).toEqual([
      [{ ...checks, toLet: { value: 12, checkedOn: '2026-12-23' } }],
    ])
  })
  it('asks for a new look when the date is not known', async () => {
    const wrapper = await mountModule({ checks: { ...checks, toLet: { value: 0, checkedOn: '' } } })
    expect(wrapper.text()).toContain('The date is not known')
    expect(wrapper.get('.link').text()).toBe('It is still the same: Rental competition now')
  })
  it("searches the listing sites for the owner's area, never the address", async () => {
    const url = (await mountModule({ area: ' Mowbray ' })).get('a').attributes('href') ?? ''
    expect(new URL(url).searchParams.get('q')).toBe('site:property24.com to rent Mowbray')
    const wrapper = await mountModule({ area: ' ' })
    expect(wrapper.html()).not.toContain('google.com/search')
    expect(wrapper.text()).toContain("Fill in the property's area")
  })
  it('shows how fast homes let, with the credit and the agents', async () => {
    const wrapper = await mountModule()
    const text = plainText(wrapper)
    expect(text).toContain('Homes in Mowbray take about 18 days to let.')
    expect(text).toContain('Listings in Mowbray now: 63, typically advertised for 36 days so far.')
    expect(text).toContain('Updated on 23 Dec 2026')
    expect(text).not.toContain('whole town')
    expect(wrapper.get('h4').text()).toBe('Letting agents')
    expect(text).toContain('Google lists all estate agents together')
    expect(wrapper.find('a[href="https://findhomes.test/mowbray"]').exists()).toBe(true)
    expect(wrapper.find('a[href*="creativecommons.org/licenses/by/4.0"]').exists()).toBe(true)
  })
  it('says when the figures are for the town, and leaves out a missing one', async () => {
    vi.mocked(findLettingSpeed).mockResolvedValue({
      ...speed,
      isTown: true,
      daysToLet: null,
      daysAdvertised: 1,
    })
    const text = plainText(await mountModule())
    expect(text).toContain('these are for the whole town')
    expect(text).toContain('advertised for 1 day so far')
    expect(text).not.toContain('take about')
  })
  it('says when there are no letting figures, and still lists the agents', async () => {
    vi.mocked(findLettingSpeed).mockResolvedValue(null)
    const text = plainText(await mountModule())
    expect(text).toContain('FindHomes has no figures for this location')
    expect(text).toContain('Mowbray Lettings')
  })
  it('keeps the letting figures when the agents fail, and the other way round', async () => {
    vi.mocked(findLettingAgents).mockRejectedValueOnce(new Error('Quota used up'))
    vi.mocked(findLettingSpeed)
      .mockResolvedValueOnce(speed)
      .mockRejectedValueOnce(new Error('Down'))
    const wrapper = await mountModule()
    const search = wrapper.get('output[aria-label="Letting search"]')
    expect(search.text()).toBe('Google Places: Quota used up')
    expect(plainText(wrapper)).toContain('take about 18 days to let')
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(search.text()).toBe('Down')
    const text = plainText(wrapper)
    expect(text).toContain('Mowbray Lettings')
    expect(text).not.toContain('no public figures')
  })
  it('shows what is for sale, with the credit', async () => {
    const wrapper = await mountModule()
    const rows = wrapper
      .findAll('tbody tr')
      .map((row) => row.findAll('th, td').map((cell) => cell.text()))
    expect(rows).toEqual([
      ['Homes, land and farms', '1\u00a0013', 'R1,5m', 'R950k', 'R7,8m'],
      ['Townhouses', '0', 'None', 'None', 'None'],
    ])
    expect(plainText(wrapper)).toContain('For sale in Mowbray now')
    expect(plainText(wrapper)).not.toContain('whole town')
    expect(wrapper.find('a[href="https://findhomes.test/for-sale/mowbray"]').exists()).toBe(true)
  })
  it('says when the sale figures are for the town, or missing', async () => {
    vi.mocked(findHomesForSale).mockResolvedValueOnce({ ...homes, isTown: true })
    expect(plainText(await mountModule())).toContain('these are for the whole town')
    vi.mocked(findHomesForSale).mockResolvedValueOnce(null)
    expect(plainText(await mountModule())).toContain('no sale figures for this location')
  })
  it('explains a failed sale search and tries again', async () => {
    vi.mocked(findHomesForSale).mockRejectedValueOnce(new Error('Down'))
    const wrapper = await mountModule()
    const search = wrapper.get('output[aria-label="Homes for sale search"]')
    expect(search.text()).toBe('Down')
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(search.text()).toBe('')
    expect(plainText(wrapper)).toContain('For sale in Mowbray now')
  })
  it('lists the developments', async () => {
    const text = (await mountModule()).text().replaceAll(/\s+/g, ' ')
    expect(text).toContain('1 200 homes on 1 site, at least 1 200 of them in blocks of flats.')
    expect(text).toContain(
      'ERF 1 MOWBRAY, 1 200 homes, NEW FLATS, approved 09 Jun 2026, estimated completion Feb 2027 to Jun 2028',
    )
    expect(text).toContain('None found.')
    expect(text).toContain('The data last changed on 01 Sept 2026.')
  })
  it('does not mention flats when none are marked', async () => {
    const planned = [{ ...flats, homes: 1, flats: 0 }]
    vi.mocked(findDevelopments).mockResolvedValue({ ...developments, planned })
    expect((await mountModule()).text().replaceAll(/\s+/g, ' ')).toContain('1 home on 1 site.')
  })
  it('shows five and folds away the rest, and copes with missing figures', async () => {
    const planned = [1, 2, 3, 4, 5, 6].map((id) => ({
      ...flats,
      id: String(id),
      homes: null,
      date: null,
      expected: null,
    }))
    vi.mocked(findDevelopments).mockResolvedValue({ ...developments, planned, building: null })
    const wrapper = await mountModule()
    const items = wrapper.findAll('li').filter((item) => item.text().startsWith('ERF'))
    expect(items.map((item) => item.text())).toEqual(
      Array.from({ length: 6 }, () => 'ERF 1 MOWBRAY, NEW FLATS, approved'),
    )
    expect(wrapper.get('details summary').text()).toBe('Show 1 more')
    expect(wrapper.findAll('details li')).toHaveLength(1)
    expect(wrapper.text()).toContain('6 sites.')
    expect(wrapper.text()).toContain('does not publish what is being built')
  })
  it('says when the estimated completion is near or past', async () => {
    const planned = [
      { ...flats, id: 'near', expected: { from: '2026-11-01', to: '2027-11-01' } },
      { ...flats, id: 'past', expected: { from: '2025-01-01', to: '2026-01-01' } },
    ]
    vi.mocked(findDevelopments).mockResolvedValue({ ...developments, planned })
    const text = plainText(await mountModule())
    expect(text).toContain('estimated completion by Nov 2027')
    expect(text).toContain('past the usual time to finish')
  })
  it('says when there is no data', async () => {
    vi.mocked(findDevelopments).mockResolvedValue(null)
    expect((await mountModule()).text()).toContain('The app has no public data on new developments')
  })
  it('explains a failure and tries again', async () => {
    vi.mocked(findDevelopments).mockRejectedValueOnce(new Error('Not available'))
    const wrapper = await mountModule()
    const search = wrapper.get('output[aria-label="Development search"]')
    expect(search.text()).toBe('Not available')
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(search.text()).toBe('')
    expect(wrapper.text()).toContain('ERF 1 MOWBRAY')
  })
  it('shows what was finished lately, where the city says so', async () => {
    const finished = [{ ...flats, stage: 'finished', expected: null }]
    vi.mocked(findDevelopments).mockResolvedValueOnce({ ...developments, finished })
    const text = plainText(await mountModule())
    expect(text).toContain('Finished there in the last 2 years:')
    expect(text).toContain('NEW FLATS, finished 09 Jun 2026')
    vi.mocked(findDevelopments).mockResolvedValueOnce({ ...developments, finished: null })
    expect(plainText(await mountModule())).not.toContain('Finished there')
  })
  it('shows building sites and vacant land where the city has no plans', async () => {
    vi.mocked(findDevelopments).mockResolvedValue(null)
    const wrapper = await mountModule()
    const text = plainText(wrapper)
    expect(text).toContain('The Modern')
    expect(text).toContain('OpenStreetMap contributors')
    expect(text).toContain('Mixed Use: 2, about 40 ha')
    expect(text).toContain('Commercial: 1, under 1 hectare')
    expect(wrapper.find('a[href="https://land.test"]').exists()).toBe(true)
  })
  it('says when no vacant land is listed, or there is no list', async () => {
    vi.mocked(findVacantLand).mockResolvedValueOnce({ ...land, groups: [] })
    expect(plainText(await mountModule())).toContain('No vacant land is listed within')
    vi.mocked(findVacantLand).mockResolvedValueOnce(null)
    expect(plainText(await mountModule())).toContain('no city list of vacant land')
  })
  it('shows the building sites while the vacant land is still loading', async () => {
    let finish: (found: VacantLand) => void = () => {}
    vi.mocked(findVacantLand).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const wrapper = await mountModule()
    const search = wrapper.get('output[aria-label="Vacant land search"]')
    expect(wrapper.text()).toContain('The Modern')
    expect(search.text()).toBe('Looking for vacant land…')
    finish(land)
    await flushPromises()
    expect(search.text()).toBe('')
    expect(plainText(wrapper)).toContain('Mixed Use')
  })
  it.each([
    ['Building site search', findBuildingSites, 'The Modern', 'Mixed Use'],
    ['Vacant land search', findVacantLand, 'Mixed Use', 'The Modern'],
  ])('explains a failed %s, keeps the other, and tries again', async (label, find, own, other) => {
    vi.mocked<(place: Place) => Promise<unknown>>(find).mockRejectedValueOnce(new Error('Down'))
    const wrapper = await mountModule()
    const search = wrapper.get(`output[aria-label="${label}"]`)
    expect(search.text()).toBe('Down')
    expect(plainText(wrapper)).toContain(other)
    expect(plainText(wrapper)).not.toContain(own)
    expect(plainText(wrapper)).not.toContain('no city list of vacant land')
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(search.text()).toBe('')
    expect(plainText(wrapper)).toContain(own)
    const others = [findBuildingSites, findVacantLand].filter((item) => item !== find)
    for (const item of others) expect(item).toHaveBeenCalledTimes(1)
  })
  it('shows the older photo beside the newest, with their dates', async () => {
    const wrapper = await mountModule()
    expect(wrapper.findAll('figcaption').map((day) => day.text())).toEqual([
      '15 Dec 2025',
      '15 Dec 2026',
    ])
    expect(plainText(wrapper)).toContain('Contains modified Copernicus Sentinel data')
    expect(wrapper.find('a[href*="basemap=satellite"]').exists()).toBe(true)
    await wrapper.get('img').trigger('error')
    expect(wrapper.findAll('img')).toHaveLength(1)
    expect(wrapper.text()).toContain('This photo did not load.')
  })
  it('still links to Google when there is no clear photo', async () => {
    vi.mocked(findSatelliteViews).mockResolvedValue({ latest: null, yearAgo: null })
    const wrapper = await mountModule()
    expect(wrapper.text()).toContain('No clear satellite photo was found')
    expect(wrapper.find('a[href*="basemap=satellite"]').exists()).toBe(true)
  })
  it('says which photo is missing', async () => {
    vi.mocked(findSatelliteViews).mockResolvedValueOnce({ ...views, latest: null })
    expect(plainText(await mountModule())).toContain('This one is about a year old.')
    vi.mocked(findSatelliteViews).mockResolvedValueOnce({ ...views, yearAgo: null })
    expect(plainText(await mountModule())).toContain('No clear photo from a year ago')
  })
  it('explains a failed photo search and tries again', async () => {
    vi.mocked(findSatelliteViews).mockRejectedValueOnce(new Error('Photos down'))
    const wrapper = await mountModule()
    const search = wrapper.get('output[aria-label="Satellite search"]')
    expect(search.text()).toBe('Photos down')
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(search.text()).toBe('')
    expect(wrapper.findAll('img')).toHaveLength(2)
  })
})
