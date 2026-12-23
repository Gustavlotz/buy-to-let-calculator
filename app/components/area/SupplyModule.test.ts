// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../location/shared'
import { findDevelopments, type Development, type Developments } from '../../location/supply'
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
const mountModule = async (changes: object = {}) => {
  const wrapper = mount(SupplyModule, {
    props: { place, notes: '', ...changes },
  })
  await flushPromises()
  return wrapper
}

describe('SupplyModule', () => {
  beforeEach(() => {
    vi.mocked(findDevelopments).mockReset().mockResolvedValue(developments)
  })

  it('keeps notes without a location, and labels the parts that are not built', async () => {
    const wrapper = await mountModule({ place: null })
    expect(findDevelopments).not.toHaveBeenCalled()
    expect(wrapper.findAll('.badge')).toHaveLength(3)
    await wrapper.get('textarea').setValue('Two new blocks next door')
    expect(wrapper.emitted('update:notes')).toEqual([['Two new blocks next door']])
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
