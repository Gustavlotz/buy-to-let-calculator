// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPlace, suggestPlaces } from '../location/shared'
import LocationPicker from './LocationPicker.vue'

vi.mock(import('../location/shared'), async (original) => ({
  ...(await original()),
  getPlace: vi.fn<typeof getPlace>(),
  suggestPlaces: vi.fn<typeof suggestPlaces>(),
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: 'key' } }))

const status = async () => {
  const wrapper = mount(LocationPicker, { props: { modelValue: 'ChIJ1', place: null } })
  await flushPromises()
  return wrapper.get('output[aria-label="Location lookup"]')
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
  it('keeps the chosen address in the field, ready for another search', async () => {
    const place = { placeId: 'ChIJ1', address: '1 Main Road', latitude: -33.9, longitude: 18.4 }
    vi.mocked(getPlace).mockResolvedValue(place)
    vi.mocked(suggestPlaces).mockResolvedValue([
      { placeId: 'ChIJ2', title: 'Long Street', detail: 'Cape Town' },
    ])
    const wrapper = mount(LocationPicker, { props: { modelValue: 'ChIJ1', place: null } })
    await flushPromises()
    await wrapper.setProps({ place })
    const input = wrapper.get('input')
    expect(input.element.value).toBe('1 Main Road')

    await input.setValue('long street')
    await vi.advanceTimersByTimeAsync(300)
    await wrapper.get('.suggestions button').trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([['ChIJ2']])
  })
  it('selects a new address while the field has the focus, so that typing replaces it', async () => {
    const place = { placeId: 'ChIJ1', address: '1 Main Road', latitude: -33.9, longitude: 18.4 }
    vi.mocked(getPlace).mockResolvedValue(place)
    const wrapper = mount(LocationPicker, {
      props: { modelValue: 'ChIJ1', place: null },
      attachTo: document.body,
    })
    const input = wrapper.get('input').element
    input.focus()
    await wrapper.setProps({ place })
    await flushPromises()
    expect(input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0)).toBe(
      '1 Main Road',
    )
    wrapper.unmount()
  })
  it('does not replace what is being typed when the address arrives', async () => {
    const place = { placeId: 'ChIJ1', address: '1 Main Road', latitude: -33.9, longitude: 18.4 }
    vi.mocked(getPlace).mockResolvedValue(place)
    const wrapper = mount(LocationPicker, { props: { modelValue: 'ChIJ1', place: null } })
    await wrapper.get('input').setValue('lo')
    await wrapper.setProps({ place })
    expect(wrapper.get('input').element.value).toBe('lo')
  })
  it('drops a half-typed search when the field is left or the location removed', async () => {
    const place = { placeId: 'ChIJ1', address: '1 Main Road', latitude: -33.9, longitude: 18.4 }
    vi.mocked(getPlace).mockResolvedValue(place)
    const wrapper = mount(LocationPicker, { props: { modelValue: 'ChIJ1', place } })
    await flushPromises()
    await wrapper.setProps({ place })
    const input = wrapper.get('input')
    await input.setValue('12 lo')
    await input.trigger('focusout')
    expect(input.element.value).toBe('1 Main Road')

    await input.setValue('12 lo')
    const buttons = wrapper.findAll('button')
    await buttons.find((item) => item.text() === 'Remove location')?.trigger('click')
    await wrapper.setProps({ modelValue: '', place: null })
    await flushPromises()
    expect(input.element.value).toBe('')
  })
  it('looks up the same place again when that failed before', async () => {
    vi.mocked(getPlace).mockRejectedValue(new Error('Over quota'))
    vi.mocked(suggestPlaces).mockResolvedValue([{ placeId: 'ChIJ1', title: 'Main', detail: '' }])
    const wrapper = mount(LocationPicker, { props: { modelValue: 'ChIJ1', place: null } })
    await flushPromises()
    await wrapper.get('input').setValue('main road')
    await vi.advanceTimersByTimeAsync(300)
    await wrapper.get('.suggestions button').trigger('click')
    expect(getPlace).toHaveBeenCalledTimes(2)
  })
  it('can try a failed lookup again', async () => {
    vi.mocked(getPlace).mockRejectedValue(new Error('Over quota'))
    const wrapper = mount(LocationPicker, { props: { modelValue: 'ChIJ1', place: null } })
    await flushPromises()
    const buttons = wrapper.findAll('button')
    await buttons.find((item) => item.text() === 'Try again Location lookup')?.trigger('click')
    expect(getPlace).toHaveBeenCalledTimes(2)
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
