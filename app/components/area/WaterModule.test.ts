// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../location/shared'
import {
  findWaterAlerts,
  loadWaterList,
  type Suburb,
  type WaterAlert,
  type WaterList,
} from '../../location/water'
import BlueDropScore from './BlueDropScore.vue'
import WaterModule from './WaterModule.vue'

vi.mock(import('../../location/water'), async (original) => ({
  ...(await original()),
  findWaterAlerts: vi.fn<typeof findWaterAlerts>(),
  loadWaterList: vi.fn<typeof loadWaterList>(),
}))

const place: Place = { placeId: 'home', address: '1 Main Rd', latitude: -34, longitude: 18.4 }
/** A square of one degree, from the given longitude. */
const suburb = (name: string, alerts: number, west: number): Suburb => ({
  name,
  alerts,
  polygons: [
    [
      [
        [west, -35],
        [west + 1, -35],
        [west + 1, -33],
        [west, -33],
      ],
    ],
  ],
})
const list: WaterList = {
  version: 1,
  checkedOn: '2026-12-22T12:00:00Z',
  suburbs: [
    suburb('HOUT BAY', 185, 18),
    suburb('STRAND', 4, 19),
    suburb('PAROW', 1, 20),
    suburb('BISHOPSCOURT', 0, 21),
  ],
}
const alert: WaterAlert = {
  id: 1,
  title: 'Burst pipe',
  location: 'Main Road',
  isPlanned: false,
  start: '2026-12-22T14:30:00Z',
  expectedEnd: '2026-12-22T22:30:00Z',
  coversPlace: true,
}
const mountModule = async (chosen: Place | null = place) => {
  const wrapper = mount(WaterModule, {
    props: { place: chosen, notes: '' },
    global: { stubs: { BlueDropScore: true } },
  })
  await flushPromises()
  return wrapper
}

describe('WaterModule', () => {
  beforeEach(() => {
    vi.mocked(findWaterAlerts).mockReset().mockResolvedValue([])
    vi.mocked(loadWaterList).mockReset().mockResolvedValue(list)
  })

  it('does not search without a location, but keeps notes', async () => {
    const wrapper = await mountModule(null)
    expect(loadWaterList).not.toHaveBeenCalled()
    await wrapper.get('textarea').setValue('Has a borehole')
    expect(wrapper.emitted('update:notes')).toEqual([['Has a borehole']])
  })
  it("compares the suburb's alerts with other suburbs", async () => {
    const wrapper = await mountModule()
    expect(wrapper.get('.finding').text()).toMatch(
      /HOUT BAY: 185 unplanned water\s+alerts in the 12 months to 22 Dec 2026\..*typically had\s+4\./s,
    )
    expect(wrapper.text()).toContain('No current or planned water alerts here.')
    expect(wrapper.getComponent(BlueDropScore).props('place')).toEqual(place)
  })
  it.each([
    [20.5, /PAROW: 1 unplanned water\s+alert in/],
    [21.5, /BISHOPSCOURT: no unplanned water\s+alerts in/],
  ])('counts the alerts at longitude %s', async (longitude, text) => {
    const wrapper = await mountModule({ ...place, longitude })
    expect(wrapper.get('.finding').text()).toMatch(text)
  })
  it('lists alerts in South African time', async () => {
    const other = { ...alert, id: 2, location: '', isPlanned: true, coversPlace: false }
    vi.mocked(findWaterAlerts).mockResolvedValue([alert, other])
    const [first, second] = (await mountModule()).findAll('li').map((item) => item.text())
    expect(first).toMatch(
      /^Burst pipe, Main Road\s+\(unplanned,\s+22 Dec 2026, 16:30 to 23 Dec 2026, 00:30,\s+may affect this address\)$/,
    )
    expect(second).toMatch(/^Burst pipe\s+\(planned,.*elsewhere in the suburb\)$/s)
  })
  it('says when an alert has no end time', async () => {
    vi.mocked(findWaterAlerts).mockResolvedValue([{ ...alert, expectedEnd: null }])
    const text = (await mountModule()).get('li').text()
    expect(text).toMatch(/from 22 Dec 2026, 16:30, no end time given/)
  })
  it('says when there is no data', async () => {
    const wrapper = await mountModule({ ...place, longitude: 28 })
    expect(wrapper.get('.finding').text()).toContain('no outage data for this location')
    expect(findWaterAlerts).not.toHaveBeenCalled()
  })
  it('shows the history when the current alerts fail, and tries again', async () => {
    vi.mocked(findWaterAlerts).mockRejectedValueOnce(new Error('Not available'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('Not available')
    expect(wrapper.text()).toContain('185 unplanned')
    expect(wrapper.text()).not.toContain('No current or planned water alerts')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('output').text()).toBe('')
    expect(wrapper.text()).toContain('No current or planned water alerts')
  })
  it('explains when the list is not available', async () => {
    vi.mocked(loadWaterList).mockRejectedValue(new Error('No list'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('No list')
    expect(wrapper.find('.finding').exists()).toBe(false)
  })
})
