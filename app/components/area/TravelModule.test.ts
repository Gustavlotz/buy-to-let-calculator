// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { suggestPlaces } from '../../location/shared'
import { findTravelTime } from '../../location/travel'
import { doc } from '../../model/store'
import TravelModule from './TravelModule.vue'

vi.mock(import('../../location/travel'), async (original) => ({
  ...(await original()),
  findTravelTime: vi.fn<typeof findTravelTime>(),
}))
vi.mock(import('../../location/shared'), async (original) => ({
  ...(await original()),
  suggestPlaces: vi.fn<typeof suggestPlaces>(),
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: 'key' } }))

const place = { placeId: 'home', address: '1 Main Rd', latitude: -33.9, longitude: 18.4 }
const work = { placeId: 'work', name: 'Work' }
const mountModule = async (chosen: typeof place | null = place) => {
  const wrapper = mount(TravelModule, { props: { place: chosen }, attachTo: document.body })
  await flushPromises()
  return wrapper
}
const times = (wrapper: Awaited<ReturnType<typeof mountModule>>) =>
  wrapper.findAll('dd').map((item) => item.text())

describe('TravelModule', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00Z') })
    doc.value.destinations = [{ ...work }]
    vi.mocked(findTravelTime)
      .mockReset()
      .mockImplementation((_key, _from, _to, mode) =>
        Promise.resolve(
          mode === 'DRIVE' ? { minutes: 25, isWalk: false } : { minutes: 65, isWalk: false },
        ),
      )
  })
  enableAutoUnmount(afterEach)
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows both times, when they are for, and the credit', async () => {
    const wrapper = await mountModule()
    expect(times(wrapper)).toEqual(['25\u00a0min', '1\u00a0h 5\u00a0min'])
    expect(wrapper.get('.warning').text()).toContain('07:30 on Tuesday 29 December')
    expect(wrapper.get('.credit').text()).toBe('Google Maps')
    expect(wrapper.get('li a').attributes('href')).toContain('destination_place_id=work')
  })
  it('does not search without a location or a destination', async () => {
    const wrapper = await mountModule(null)
    expect(wrapper.get<HTMLInputElement>('li input').element.value).toBe('Work')
    doc.value.destinations = []
    await wrapper.setProps({ place })
    await flushPromises()
    expect(findTravelTime).not.toHaveBeenCalled()
    expect(wrapper.find('.credit').exists()).toBe(false)
  })
  it('adds a place under the text that was typed, then searches again', async () => {
    const wrapper = await mountModule()
    vi.mocked(suggestPlaces).mockResolvedValue([{ placeId: 'campus', title: 'UCT', detail: '' }])
    await wrapper.get('input[type="search"]').setValue(' Campus ')
    await vi.advanceTimersByTimeAsync(300)
    await wrapper.get('.suggestions button').trigger('click')
    await flushPromises()
    expect(doc.value.destinations).toEqual([work, { placeId: 'campus', name: 'Campus' }])
    expect(times(wrapper)).toHaveLength(4)
    const search = wrapper.get<HTMLInputElement>('input[type="search"]').element
    expect(search.value).toBe('')
    expect(document.activeElement).toBe(search)
  })
  it('keeps the name of a place that is picked again', async () => {
    const wrapper = await mountModule()
    vi.mocked(suggestPlaces).mockResolvedValue([{ placeId: 'work', title: 'Office', detail: '' }])
    await wrapper.get('input[type="search"]').setValue('office')
    await vi.advanceTimersByTimeAsync(300)
    await wrapper.get('.suggestions button').trigger('click')
    await flushPromises()
    expect(doc.value.destinations).toEqual([work])
    expect(document.activeElement).toBe(wrapper.get('li input').element)
  })
  it('moves the focus to the fifth place, as the search field is gone', async () => {
    doc.value.destinations = ['a', 'b', 'c', 'd'].map((id) => ({ placeId: id, name: id }))
    const wrapper = await mountModule()
    vi.mocked(suggestPlaces).mockResolvedValue([{ placeId: 'e', title: 'Gym', detail: '' }])
    await wrapper.get('input[type="search"]').setValue('gym')
    await vi.advanceTimersByTimeAsync(300)
    await wrapper.get('.suggestions button').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.findAll('li input')[4]?.element)
  })
  it('names a place after the search that found it, not what was typed since', async () => {
    const wrapper = await mountModule()
    vi.mocked(suggestPlaces).mockResolvedValue([{ placeId: 'campus', title: 'UCT', detail: '' }])
    const search = wrapper.get('input[type="search"]')
    await search.setValue('campus')
    await vi.advanceTimersByTimeAsync(300)
    await search.setValue('gym')
    await wrapper.get('.suggestions button').trigger('click')
    expect(doc.value.destinations.at(-1)).toEqual({ placeId: 'campus', name: 'campus' })
  })
  it('renames a place without searching again, and never to nothing', async () => {
    const wrapper = await mountModule()
    const name = wrapper.get<HTMLInputElement>('li input')
    await name.setValue(' Office ')
    await name.trigger('change')
    expect(doc.value.destinations).toEqual([{ placeId: 'work', name: 'Office' }])
    await name.setValue(' ')
    await name.trigger('change')
    expect(name.element.value).toBe('Office')
    expect(doc.value.destinations).toEqual([{ placeId: 'work', name: 'Office' }])
    expect(findTravelTime).toHaveBeenCalledTimes(2)
  })
  it('asks once for each time when the first place is added', async () => {
    doc.value.destinations = []
    await mountModule()
    doc.value.destinations = [work]
    await flushPromises()
    expect(findTravelTime).toHaveBeenCalledTimes(2)
  })
  it('removes a place, and moves the focus to the search field', async () => {
    const wrapper = await mountModule()
    await wrapper.get('li button').trigger('click')
    await flushPromises()
    expect(doc.value.destinations).toEqual([])
    expect(wrapper.find('.warning').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('input[type="search"]').element)
  })
  it('stops at five places', async () => {
    doc.value.destinations = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ placeId: id, name: id }))
    expect((await mountModule()).find('input[type="search"]').exists()).toBe(false)
  })
  it('says when there is no route or only a walk', async () => {
    vi.mocked(findTravelTime)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ minutes: 9, isWalk: true })
    expect(times(await mountModule())).toEqual(['No route known', '9\u00a0min, all on foot'])
  })
  it('keeps the times that were found when others fail, and can try again', async () => {
    vi.mocked(findTravelTime).mockRejectedValueOnce(new Error('Not enabled'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('Google Routes: Not enabled')
    expect(times(wrapper)).toEqual(['Unknown', '1\u00a0h 5\u00a0min'])
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(times(wrapper)[0]).toBe('25\u00a0min')
  })
})
