// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { emptyDocument } from '../model/document'
import { DEFAULT_ASSUMPTIONS } from '../model/fields'
import { addProperty, doc, outdatedRates, setAssumption, setOverride } from '../model/store'
import AssumptionsPage from '../pages/assumptions.vue'
import OutdatedRates from './OutdatedRates.vue'
import PropertyDetail from './PropertyDetail.vue'

const old = { bondRatePct: 11.25, officialRatePct: 8.75, donationsExemption: 100_000 }

describe('outdated saved rates', () => {
  beforeEach(() => {
    doc.value = emptyDocument()
  })
  const saveOldRates = () => Object.assign(doc.value.assumptions, old)

  it('says nothing while the saved rates are current', () => {
    expect(
      mount(OutdatedRates, { props: { property: null } })
        .find('.warning')
        .exists(),
    ).toBe(false)
  })
  it('lists the old and current rates and replaces them', async () => {
    saveOldRates()
    const wrapper = mount(OutdatedRates, { props: { property: null } })
    const text = wrapper.text().replaceAll(/\s+/g, ' ')
    expect(text).toContain('Bond rate: 11,25% saved, prime is now 10,75%.')
    expect(text).toContain('SARS official interest rate: 8,75% saved, now 8,25%.')
    expect(text).toContain('Donations tax exemption left: R100 000 saved')
    const use = wrapper.findAll('button').filter((button) => button.text().startsWith('Use'))
    await Promise.all(use.map((button) => button.trigger('click')))
    expect(doc.value.assumptions).toEqual(DEFAULT_ASSUMPTIONS)
    expect(wrapper.find('.warning').exists()).toBe(false)
  })
  it("keeps an old bond rate or exemption as the owner's own, but not the SARS rate", async () => {
    saveOldRates()
    const wrapper = mount(OutdatedRates, { props: { property: null } })
    const keep = () =>
      wrapper.findAll('button').filter((button) => button.text().startsWith('Keep'))
    expect(keep()).toHaveLength(2)
    await keep()[0]!.trigger('click')
    await keep()[0]!.trigger('click')
    expect(outdatedRates()).toEqual(['officialRatePct'])
    expect(doc.value.assumptions).toMatchObject(old)
  })
  it('accepts an entered offer, but still follows prime when prime was entered', () => {
    setAssumption('bondRatePct', 10.25)
    expect(outdatedRates()).toEqual([])
    setAssumption('bondRatePct', DEFAULT_ASSUMPTIONS.bondRatePct)
    saveOldRates()
    expect(outdatedRates()).toContain('bondRatePct')
  })
  it("leaves out the trust's rates for an individual", () => {
    saveOldRates()
    doc.value.assumptions.owner = 'personal'
    expect(outdatedRates()).toEqual(['bondRatePct'])
  })
  it('checks the rates that a property uses, without buttons', () => {
    saveOldRates()
    addProperty()
    const property = doc.value.properties[0]!
    const wrapper = mount(OutdatedRates, { props: { property } })
    expect(wrapper.text()).toContain('These results use outdated rates.')
    expect(wrapper.find('button').exists()).toBe(false)
    setOverride(property, 'bondRatePct', 10.25)
    setOverride(property, 'officialRatePct', 9)
    expect(outdatedRates(property)).toEqual(['officialRatePct', 'donationsExemption'])
    setOverride(property, 'officialRatePct', DEFAULT_ASSUMPTIONS.officialRatePct)
    expect(outdatedRates(property)).toEqual(['donationsExemption'])
  })
  it('lets the shared trust rates be corrected when only a property uses a trust', () => {
    saveOldRates()
    doc.value.assumptions.owner = 'personal'
    addProperty()
    setOverride(doc.value.properties[0]!, 'owner', 'trust')
    expect(outdatedRates()).toEqual(['bondRatePct', 'officialRatePct', 'donationsExemption'])
  })
  it('does not warn a property that uses a shared rate the owner entered', () => {
    setAssumption('bondRatePct', 10.25)
    addProperty()
    expect(outdatedRates(doc.value.properties[0])).toEqual([])
  })
  it('is on the page of a property', () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: '' } }))
    saveOldRates()
    addProperty()
    const wrapper = mount(PropertyDetail, { props: { property: doc.value.properties[0]! } })
    expect(wrapper.text()).toContain('These results use outdated rates.')
  })
  it('is on the Assumptions page, and moves the keyboard focus as rates are corrected', async () => {
    saveOldRates()
    doc.value.assumptions.owner = 'personal'
    const wrapper = mount(AssumptionsPage, { attachTo: document.body })
    const button = () => wrapper.get('[aria-label="Outdated saved rates"] button')
    expect(button().text()).toBe('Use 10,75% for Bond rate')
    doc.value.assumptions.owner = 'trust'
    await nextTick()
    await button().trigger('click')
    await flushPromises()
    expect(document.activeElement?.textContent).toContain('for SARS official interest rate')
    await button().trigger('click')
    await flushPromises()
    await button().trigger('click')
    await flushPromises()
    expect(document.activeElement?.textContent).toBe('Assumptions')
    wrapper.unmount()
  })
})
