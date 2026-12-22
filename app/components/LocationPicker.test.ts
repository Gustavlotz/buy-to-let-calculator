// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPlace, suggestPlaces } from '../location/googlePlaces'
import LocationPicker from './LocationPicker.vue'

vi.mock(import('../location/googlePlaces'), async (original) => ({
  ...(await original()),
  getPlace: vi.fn<typeof getPlace>(),
  suggestPlaces: vi.fn<typeof suggestPlaces>(),
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: 'key' } }))

const status = async () => {
  const wrapper = mount(LocationPicker, { props: { modelValue: 'ChIJ1', place: null } })
  await flushPromises()
  return wrapper.get('output')
}

const search = async (text: string) => {
  const wrapper = mount(LocationPicker, { props: { modelValue: '', place: null } })
  await wrapper.get('input').setValue(text)
  await vi.advanceTimersByTimeAsync(300)
  return wrapper
}

describe('LocationPicker', () => {
  beforeEach(() => {
    vi.mocked(getPlace).mockReset()
    vi.mocked(suggestPlaces).mockReset()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    [new TypeError('Failed to fetch'), 'Could not reach Google. Check your connection.'],
    [new Error('Key not valid'), 'Google Places: Key not valid'],
    ['odd failure', 'Google Places: odd failure'],
    [{ code: 1 }, 'Google Places: Unknown problem'],
  ])('explains a failed lookup: %s', async (error, message) => {
    vi.mocked(getPlace).mockRejectedValue(error)
    const output = await status()
    expect(output.text()).toBe(message)
    expect(output.classes()).toContain('error')
  })
  it('searches after a pause and returns the place that is picked', async () => {
    vi.mocked(suggestPlaces).mockResolvedValue([
      { placeId: 'ChIJ2', title: 'Main Road', detail: 'Claremont' },
    ])
    const wrapper = await search('main road')
    await wrapper.get('.suggestions button').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([['ChIJ2']])
  })
  it('says when nothing was found', async () => {
    vi.mocked(suggestPlaces).mockResolvedValue([])
    expect((await search('zzzz')).get('output').text()).toBe('No places found.')
  })
  it('explains a failed search', async () => {
    vi.mocked(suggestPlaces).mockRejectedValue(new Error('Over quota'))
    expect((await search('main road')).get('output').text()).toBe('Google Places: Over quota')
  })
  it('does not search for fewer than three letters', async () => {
    await search('ma')
    expect(suggestPlaces).not.toHaveBeenCalled()
  })
  it('clears the status when the place has loaded', async () => {
    vi.mocked(getPlace).mockResolvedValue({
      address: '1 Main Road',
      latitude: -33.9,
      longitude: 18.4,
    } as Awaited<ReturnType<typeof getPlace>>)
    expect((await status()).text()).toBe('')
  })
})
