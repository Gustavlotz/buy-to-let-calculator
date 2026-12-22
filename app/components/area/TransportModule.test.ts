// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NearbyItem } from '../../location/nearbyGroup'
import { findBusStops, findTransport, type TransportResult } from '../../location/transportSearch'
import TransportModule from './TransportModule.vue'

vi.mock(import('../../location/transportSearch'), () => ({
  findTransport: vi.fn<typeof findTransport>(),
  findBusStops: vi.fn<typeof findBusStops>(),
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: 'key' } }))

const place = { placeId: 'home', address: '1 Main Rd', latitude: -33.9, longitude: 18.4 }
const item = (name: string): NearbyItem => ({ placeId: name, name, distanceKm: 0.4 })
const found = (busStops: NearbyItem[], more: Partial<TransportResult> = {}): TransportResult => ({
  groups: [
    { title: 'Bus stops', radiusKm: 2, items: busStops },
    { title: 'Minibus taxi routes', radiusKm: 0.5, items: [item('Bellville – Sea Point')] },
  ],
  hasCityRanks: true,
  isPartial: false,
  ...more,
})
const mountModule = async () => {
  const wrapper = mount(TransportModule, { props: { place, notes: '' } })
  await flushPromises()
  return wrapper
}

describe('TransportModule', () => {
  beforeEach(() => {
    vi.mocked(findTransport).mockReset()
    vi.mocked(findBusStops)
      .mockReset()
      .mockResolvedValue({
        title: 'Bus stops',
        radiusKm: 2,
        items: [item('Google stop')],
        isFromGoogle: true,
      })
  })

  it('shows the saved list without asking Google, and credits OpenStreetMap', async () => {
    vi.mocked(findTransport).mockResolvedValue(found([item('Promenade')]))
    const wrapper = await mountModule()
    expect(findBusStops).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Promenade')
    expect(wrapper.text()).toContain('Bellville – Sea Point')
    expect(wrapper.find('li a').exists()).toBe(false)
    expect(wrapper.get('.warning a').attributes('href')).toContain('openstreetmap.org/copyright')
    expect(wrapper.text()).not.toMatch(/Old survey|may be incomplete|could not be downloaded/)
  })
  it('marks old surveys and explains the mark', async () => {
    vi.mocked(findTransport).mockResolvedValue(
      found([item('Recent'), { ...item('Old'), isOldSurvey: true }]),
    )
    const wrapper = await mountModule()
    expect(wrapper.findAll('li').map((row) => row.find('.badge').exists())).toEqual([
      false,
      true,
      false,
    ])
    expect(wrapper.get('.warning').text()).toContain('more than five years ago')
  })
  it('asks Google when the list has no bus stop here', async () => {
    vi.mocked(findTransport).mockResolvedValue(found([]))
    const wrapper = await mountModule()
    expect(wrapper.text()).toContain('Google stop')
    expect(wrapper.text()).not.toContain('None found')
    expect(wrapper.get('.credit').text()).toBe('Google Maps')
  })
  it.each([
    ['in place of the empty group', found([]).groups],
    ['where the group is left out', found([]).groups.slice(1)],
  ])('puts the stops from Google after the stations, %s', async (_case, others) => {
    const stations = { title: 'Train stations', radiusKm: 10, items: [item('Sea Point')] }
    const groups = [stations, ...others]
    vi.mocked(findTransport).mockResolvedValue(found([], { groups }))
    const text = (await mountModule()).text()
    const order = ['Train stations', 'Google stop', 'Minibus taxi routes'].map((title) =>
      text.indexOf(title),
    )
    expect(order).toEqual(order.toSorted((a, b) => a - b))
    expect(order).not.toContain(-1)
  })
  it('says when ranks or parts of the list are missing', async () => {
    const gaps = { hasCityRanks: false, isPartial: true }
    vi.mocked(findTransport).mockResolvedValue(found([item('Promenade')], gaps))
    const text = (await mountModule()).get('.warning').text()
    expect(text).toContain('may be incomplete')
    expect(text).toContain('could not be downloaded')
  })
  it('keeps what one source found when the other fails', async () => {
    vi.mocked(findTransport).mockRejectedValue(new Error('Not ready'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('Not ready')
    expect(wrapper.text()).toContain('Google stop')
    vi.mocked(findTransport).mockResolvedValue(found([]))
    vi.mocked(findBusStops).mockRejectedValue(new Error('Over quota'))
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('output').text()).toBe('Google Places: Over quota')
    expect(wrapper.text()).toContain('None found within 2 km.')
  })
})
