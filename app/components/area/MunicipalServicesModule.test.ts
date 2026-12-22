// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../location/shared'
import { findMunicipalServices, type MunicipalServices } from '../../location/municipal'
import MunicipalServicesModule from './MunicipalServicesModule.vue'

vi.mock(import('../../location/municipal'), async (original) => ({
  ...(await original()),
  findMunicipalServices: vi.fn<typeof findMunicipalServices>(),
}))

const place: Place = { placeId: 'home', address: '1 Main Rd', latitude: -26.2, longitude: 28 }
const services: MunicipalServices = {
  year: 2025,
  updatedOn: '2026-12-08',
  typical: { electricityPct: 102, badSpendingPct: 15 },
  figures: {
    name: 'City of Johannesburg',
    audits: [
      { year: 2025, opinion: 'qualified' },
      { year: 2024, opinion: 'unqualified_emphasis_of_matter' },
    ],
    electricityPct: 111,
    badSpending: 4_787_628_000,
    badSpendingPct: 6,
  },
}
const mountModule = async (chosen: Place | null = place) => {
  const wrapper = mount(MunicipalServicesModule, { props: { place: chosen, notes: '' } })
  await flushPromises()
  return wrapper
}

describe('MunicipalServicesModule', () => {
  beforeEach(() => {
    vi.mocked(findMunicipalServices).mockReset().mockResolvedValue(services)
  })

  it('does not search without a location, but keeps notes', async () => {
    const wrapper = await mountModule(null)
    expect(findMunicipalServices).not.toHaveBeenCalled()
    await wrapper.get('textarea').setValue('Refuse is collected on Mondays')
    expect(wrapper.emitted('update:notes')).toEqual([['Refuse is collected on Mondays']])
  })
  it('shows the audits, and explains the newest', async () => {
    const audits = (await mountModule()).findAll('li').map((item) => item.text())
    expect(audits).toHaveLength(2)
    expect(audits[0]).toMatch(/^2024\/25 audit: qualified\.\s+Parts of the accounts/)
    expect(audits[1]).toBe('2023/24 audit: unqualified.')
  })
  it('compares the money figures with what is typical', async () => {
    const text = (await mountModule()).text()
    expect(text).toMatch(/billed customers 111% of what .* in 2024\/25\. Typical is\s+102%/s)
    expect(text).toMatch(
      /2024\/25:\s+R4\u00a0787,6 million, equal to 6% of its spending\. Typical is\s+15%/,
    )
  })
  it('names the source and the day it was updated', async () => {
    const source = (await mountModule()).get('.warning').text()
    expect(source).toMatch(/National Treasury in a new tab\s*, updated 0?8 December 2026\./)
    expect(source).toMatch(/this app's own calculations/)
  })
  it('leaves out figures that are missing', async () => {
    const figures = { name: 'Mafube', audits: [] }
    vi.mocked(findMunicipalServices).mockResolvedValue({ ...services, figures })
    expect((await mountModule()).text()).not.toMatch(/billed|wasteful/)
  })
  it.each([
    [{ badSpending: 5_000_000 }, 'R5,0 million.'],
    [{ badSpending: 137_600_000, badSpendingPct: 0 }, 'R137,6 million, equal to less than 1% of'],
    [{ badSpending: 100_000, badSpendingPct: 0 }, 'R0,1 million, equal to less than 1% of'],
    [{ badSpending: 1_401, badSpendingPct: 0 }, 'R1\u00a0401, equal to less than 1% of'],
    [{ badSpending: 0, badSpendingPct: 0 }, 'none reported.'],
  ])('describes %j as "%s"', async (spending, expected) => {
    const figures = { name: 'Mafube', audits: [], ...spending }
    vi.mocked(findMunicipalServices).mockResolvedValue({ ...services, figures })
    expect((await mountModule()).text()).toContain(expected)
  })
  it('says when there are no figures', async () => {
    vi.mocked(findMunicipalServices).mockResolvedValue({ ...services, figures: null })
    expect((await mountModule()).get('.finding').text()).toContain('no municipal figures')
  })
  it('explains a failure and tries again', async () => {
    vi.mocked(findMunicipalServices).mockRejectedValueOnce(new Error('No map'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('No map')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('.finding').text()).toBe('City of Johannesburg')
  })
})
