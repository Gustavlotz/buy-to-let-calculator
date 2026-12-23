// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place, Polygon } from '../../location/shared'
import {
  CRIMES,
  findPoliceStations,
  findWatchAreas,
  loadCrime,
  loadPoliceAreas,
  type CrimeList,
  type CrimeStation,
} from '../../location/safety'
import SafetyModule from './SafetyModule.vue'

vi.mock(import('../../location/safety'), async (original) => ({
  ...(await original()),
  findPoliceStations: vi.fn<typeof findPoliceStations>(),
  findWatchAreas: vi.fn<typeof findWatchAreas>(),
  loadCrime: vi.fn<typeof loadCrime>(),
  loadPoliceAreas: vi.fn<typeof loadPoliceAreas>(),
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: 'key' } }))

const place: Place = { placeId: 'home', address: '1 Main Rd', latitude: -33.9, longitude: 18.4 }
const station = (name: string, counts: (number | null)[]): CrimeStation => ({
  name,
  district: 'City of Cape Town',
  population: 10_000,
  position: { latitude: -33.9, longitude: 18.4 },
  counts: Object.fromEntries(CRIMES.map(({ key }) => [key, counts])) as CrimeStation['counts'],
})
const list: CrimeList = {
  version: 1,
  checkedOn: '',
  years: [2015, 2020, 2025],
  stations: [station('Claremont', [200, 10, 100]), station('Mowbray', [null, 50, 50])],
}
const mountModule = async (chosenStation = '', chosen: Place | null = place) => {
  const wrapper = mount(SafetyModule, {
    props: { place: chosen, notes: '', station: chosenStation },
  })
  await flushPromises()
  return wrapper
}

const square: Polygon = [
  [
    [18, -34],
    [19, -34],
    [19, -33],
    [18, -33],
  ],
]

describe('SafetyModule', () => {
  beforeEach(() => {
    vi.mocked(loadCrime).mockReset().mockResolvedValue(list)
    vi.mocked(findWatchAreas).mockReset().mockResolvedValue(null)
    vi.mocked(loadPoliceAreas)
      .mockReset()
      .mockResolvedValue({ version: 1, areas: [{ station: 'Mowbray', polygons: [square] }] })
    vi.mocked(findPoliceStations)
      .mockReset()
      .mockResolvedValue({ title: 'Police stations', radiusKm: 15, items: [], isFromGoogle: true })
  })

  it('offers all stations without a location, and does not search', async () => {
    const wrapper = await mountModule('', null)
    expect(findPoliceStations).not.toHaveBeenCalled()
    expect(wrapper.findAll('optgroup').map((g) => g.attributes('label'))).toEqual(['All stations'])
    expect(wrapper.find('table').exists()).toBe(false)
  })
  it('saves the station the owner picks and the notes', async () => {
    const wrapper = await mountModule()
    expect(wrapper.findAll('optgroup')).toHaveLength(2)
    await wrapper.get('select').setValue('Claremont')
    expect(wrapper.emitted('update:station')).toEqual([['Claremont']])
    await wrapper.get('textarea').setValue('Active watch')
    expect(wrapper.emitted('update:notes')).toEqual([['Active watch']])
  })
  it('shows the change over five and ten years, with the source', async () => {
    const wrapper = await mountModule('Claremont')
    const cells = wrapper
      .findAll('tbody tr')[0]!
      .findAll('td')
      .map((cell) => cell.text().replaceAll('\n', ' ').split(' ').filter(Boolean).join(' '))
    expect(cells).toEqual(['100 10,0 per 1\u00a0000', '+90 from 10', '\u221250,0% from 200'])
    expect(wrapper.get('thead').text()).toContain('2025/26')
    expect(wrapper.get('.period').text()).toMatch(
      /^Cases reported from April 2025 to March 2026,.* The lines start in April 2015\.$/s,
    )
    expect(wrapper.get('.warning').text()).toContain('za-stats')
    expect(wrapper.text()).toContain('first year they have figures: Mowbray (2020/21).')
  })
  it('says when figures are missing or unchanged', async () => {
    const wrapper = await mountModule('Mowbray')
    expect(wrapper.get('.period').text()).toContain('The lines start in April 2020.')
    const cells = wrapper
      .findAll('tbody tr')[0]!
      .findAll('td')
      .map((cell) => cell.text().replaceAll('\n', ' ').split(' ').filter(Boolean).join(' '))
    expect(cells).toEqual(['50 5,0 per 1\u00a0000', 'Same from 50', 'Unknown'])
  })
  it('keeps a chosen station that the list no longer has', async () => {
    const wrapper = await mountModule('Closed')
    expect(wrapper.get('select').element.value).toBe('Closed')
    expect(wrapper.text()).toContain('Closed (no figures)')
  })
  it('says that the figures are loading', async () => {
    vi.mocked(loadCrime).mockReturnValue(new Promise(() => {}))
    const wrapper = await mountModule()
    expect(wrapper.get('output[aria-label="Crime figures"]').text()).toContain('Loading')
  })
  it('explains missing figures and tries again', async () => {
    vi.mocked(loadCrime).mockRejectedValueOnce(new Error('Not saved'))
    const wrapper = await mountModule()
    expect(wrapper.get('.error').text()).toBe('Not saved')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.find('.error').exists()).toBe(false)
    expect(wrapper.find('select').exists()).toBe(true)
  })
  it('keeps the crime figures when Google fails', async () => {
    vi.mocked(findPoliceStations).mockRejectedValue(new Error('Over quota'))
    const wrapper = await mountModule('Claremont')
    expect(wrapper.get('output').text()).toBe('Google Places: Over quota')
    expect(wrapper.find('table').exists()).toBe(true)
  })
  it('suggests the station whose area has the address in it', async () => {
    const wrapper = await mountModule('Claremont')
    expect(wrapper.text()).toContain('under Mowbray, not Claremont.')
    const button = wrapper.get('button.link')
    expect(button.text()).toBe('Use Mowbray')
    await button.trigger('click')
    expect(wrapper.emitted('update:station')).toEqual([['Mowbray']])
    await wrapper.setProps({ station: 'Mowbray' })
    expect(wrapper.find('button.link').exists()).toBe(false)
  })
  it('suggests nothing when the station has no figures', async () => {
    vi.mocked(loadPoliceAreas).mockResolvedValue({
      version: 1,
      areas: [{ station: 'Closed', polygons: [square] }],
    })
    const wrapper = await mountModule()
    expect(wrapper.find('button.link').exists()).toBe(false)
    expect(wrapper.text()).toContain('not always the responsible one')
  })
  it('lists the neighbourhood watches, or says that there are none', async () => {
    vi.mocked(findWatchAreas).mockResolvedValueOnce([
      { name: 'EDGEMEAD NHW', isVerified: true, year: 2022 },
      { name: 'OTHER NHW', isVerified: false, year: null },
    ])
    const text = (await mountModule()).text()
    expect(text).toContain('EDGEMEAD NHW (verified, 2022); OTHER NHW (not verified).')
    vi.mocked(findWatchAreas).mockResolvedValueOnce([])
    expect((await mountModule()).text()).toContain('No neighbourhood watch area on the map covers')
    expect((await mountModule()).text()).not.toContain('No neighbourhood watch')
  })
  it('keeps the police stations when the maps fail', async () => {
    vi.mocked(findWatchAreas).mockRejectedValue(new Error('No answer'))
    vi.mocked(loadPoliceAreas).mockRejectedValue(new Error('The map is not available.'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('No answer. The map is not available.')
    expect(wrapper.text()).toContain('Police stations')
  })
})
