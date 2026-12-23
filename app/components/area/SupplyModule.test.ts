// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../location/shared'
import { findDevelopments, type Development, type Developments } from '../../location/supply'
import { emptyProperty } from '../../model/document'
import SupplyModule from './SupplyModule.vue'

vi.mock(import('../../location/supply'), async (original) => ({
  ...(await original()),
  findDevelopments: vi.fn<typeof findDevelopments>(),
}))

const place: Place = { placeId: 'home', address: '1 Main Rd', latitude: -34, longitude: 18.4 }
const flats: Development = {
  id: '1',
  name: 'ERF 1 MOWBRAY',
  detail: 'NEW FLATS',
  homes: 1200,
  flats: 1200,
  date: '2026-06-09',
}
const developments: Developments = {
  area: 'MOWBRAY and 2 suburbs within 1 km',
  planned: [flats],
  building: [],
  updatedOn: '2026-09-01',
  caveat: 'Some may be finished.',
  source: { name: 'The City', url: 'https://city.test' },
}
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
    vi.mocked(findDevelopments).mockReset().mockResolvedValue(developments)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('keeps notes and counts without a location', async () => {
    const wrapper = await mountModule({ place: null, area: '' })
    expect(findDevelopments).not.toHaveBeenCalled()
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
    expect(wrapper.html()).not.toContain('google.com')
    expect(wrapper.text()).toContain("Fill in the property's area")
  })
  it('lists the developments', async () => {
    const text = (await mountModule()).text().replaceAll(/\s+/g, ' ')
    expect(text).toContain('1 200 homes on 1 site, at least 1 200 of them in blocks of flats.')
    expect(text).toContain('ERF 1 MOWBRAY, 1 200 homes, NEW FLATS, approved 09 Jun 2026')
    expect(text).toContain('None found.')
    expect(text).toContain('The data last changed on 01 Sept 2026.')
  })
  it('does not mention flats when none are marked', async () => {
    const planned = [{ ...flats, homes: 1, flats: 0 }]
    vi.mocked(findDevelopments).mockResolvedValue({ ...developments, planned })
    expect((await mountModule()).text().replaceAll(/\s+/g, ' ')).toContain('1 home on 1 site.')
  })
  it('shows at most five, and copes with missing figures', async () => {
    const planned = [1, 2, 3, 4, 5, 6].map((id) => ({
      ...flats,
      id: String(id),
      homes: null,
      date: null,
    }))
    vi.mocked(findDevelopments).mockResolvedValue({ ...developments, planned, building: null })
    const wrapper = await mountModule()
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual(
      Array.from({ length: 5 }, () => 'ERF 1 MOWBRAY, NEW FLATS'),
    )
    expect(wrapper.text()).toContain('6 sites.')
    expect(wrapper.text()).toContain('does not publish what is being built')
  })
  it('says when there is no data', async () => {
    vi.mocked(findDevelopments).mockResolvedValue(null)
    expect((await mountModule()).get('.finding').text()).toContain('no public data')
  })
  it('explains a failure and tries again', async () => {
    vi.mocked(findDevelopments).mockRejectedValueOnce(new Error('Not available'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('Not available')
    await wrapper.get('.actions button').trigger('click')
    await flushPromises()
    expect(wrapper.get('output').text()).toBe('')
    expect(wrapper.text()).toContain('ERF 1 MOWBRAY')
  })
})
