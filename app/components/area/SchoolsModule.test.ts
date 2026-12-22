// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../location/googlePlaces'
import type { NearbyGroup, NearbyItem } from '../../location/nearbyGroup'
import { findSchools, findUniversities } from '../../location/schools'
import SchoolsModule from './SchoolsModule.vue'

vi.mock(import('../../location/schools'), () => ({
  findSchools: vi.fn<typeof findSchools>(),
  findUniversities: vi.fn<typeof findUniversities>(),
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: 'key' } }))

const place: Place = { placeId: 'home', address: '1 Main Rd', latitude: -33.9, longitude: 18.4 }
const school = (name: string): NearbyItem => ({
  placeId: name,
  name,
  url: `https://maps.test/${name}`,
  distanceKm: 1.24,
  about: 'Public, no fees',
})
const universities: NearbyGroup = {
  title: 'Universities',
  radiusKm: 30,
  items: [],
  isFromGoogle: true,
}
const found = (...items: NearbyItem[]) => ({
  listDate: '2026-01-16',
  groups: [{ title: 'High schools', radiusKm: 10, items }],
})
const mountModule = async (chosen: Place | null = place) => {
  const wrapper = mount(SchoolsModule, { props: { place: chosen, notes: '' } })
  await flushPromises()
  return wrapper
}

describe('SchoolsModule', () => {
  beforeEach(() => {
    vi.mocked(findSchools).mockReset()
    vi.mocked(findUniversities).mockReset().mockResolvedValue(universities)
  })

  it('does not search without a location', async () => {
    const wrapper = await mountModule(null)
    expect(findSchools).not.toHaveBeenCalled()
    expect(wrapper.findAll('h4')).toHaveLength(0)
  })
  it('lists schools with distances and says what to check', async () => {
    vi.mocked(findSchools).mockResolvedValue(found(school('Grove')))
    const wrapper = await mountModule()
    const link = wrapper.get('li a')
    expect(link.text()).toContain('Grove')
    expect(link.attributes('href')).toBe('https://maps.test/Grove')
    expect(wrapper.get('.about').text()).toBe('Public, no fees')
    expect(wrapper.get('.distance').text()).toBe('1,2\u00a0km')
    expect(wrapper.text()).toContain('None found within 30 km.')
    expect(wrapper.get('.credit').text()).toBe('Google Maps')
    expect(wrapper.get('.warning').text()).toMatch(/16 January 2026.*Check quality/s)
  })
  it('shows five schools until asked for more', async () => {
    const seven = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name) => school(name))
    vi.mocked(findSchools).mockResolvedValue(found(...seven))
    const wrapper = await mountModule()
    expect(wrapper.findAll('li')).toHaveLength(5)
    const more = wrapper.get('button')
    expect(more.text()).toContain('Show 2 more')
    await more.trigger('click')
    expect(wrapper.findAll('li')).toHaveLength(7)
    await more.trigger('click')
    expect(wrapper.findAll('li')).toHaveLength(5)
  })
  it('explains a failure and tries again', async () => {
    vi.mocked(findSchools).mockRejectedValue(new Error('Not ready'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('Not ready')
    expect(wrapper.text()).toContain('Universities')
    vi.mocked(findSchools).mockResolvedValue(found(school('Grove')))
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('output').text()).toBe('')
    expect(wrapper.text()).toContain('Grove')
  })
  it('keeps the official schools when Google fails', async () => {
    vi.mocked(findSchools).mockResolvedValue(found(school('Grove')))
    vi.mocked(findUniversities).mockRejectedValue(new Error('Over quota'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('Google Places: Over quota')
    expect(wrapper.text()).toContain('Grove')
    expect(wrapper.find('.credit').exists()).toBe(false)
  })
  it('ignores a late answer for the previous location', async () => {
    const late = Promise.withResolvers<ReturnType<typeof found>>()
    vi.mocked(findSchools).mockReturnValue(late.promise)
    const wrapper = await mountModule()
    vi.mocked(findSchools).mockResolvedValue(found(school('New')))
    await wrapper.setProps({ place: { ...place, placeId: 'other' } })
    late.resolve(found(school('Old')))
    await flushPromises()
    expect(wrapper.text()).toContain('New')
    expect(wrapper.text()).not.toContain('Old')
  })
})
