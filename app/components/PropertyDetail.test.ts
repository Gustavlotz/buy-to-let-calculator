// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import {
  addProperty,
  confirmSetting,
  doc,
  setOverride,
  unconfirmedSettings,
  updateProperty,
} from '../model/store'
import PropertyDetail from './PropertyDetail.vue'
import type { PropertyTab } from './propertyTabs'

vi.mock(import('../location/shared'), async (original) => ({
  ...(await original()),
  getPlace: () => Promise.reject(new Error('No lookups in tests')),
}))
vi.stubGlobal('useRuntimeConfig', () => ({ public: { googlePlacesKey: 'key' } }))

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn<() => void>()
    disconnect = vi.fn<() => void>()
  },
)

const current = () => doc.value.properties[0]!
const mountDetail = (tab: PropertyTab = 'property') =>
  mount(PropertyDetail, { props: { property: current(), tab } })

describe('PropertyDetail', () => {
  beforeEach(() => {
    doc.value.properties = []
    doc.value.confirmed = []
    addProperty()
    updateProperty(current(), { price: 1_000_000, rent: 10_000 })
  })

  it('writes the form fields to the store', async () => {
    const wrapper = mountDetail()
    const text = { name: 'Flat', area: 'Claremont', 'rent-source': 'Agent', url: 'https://a.test' }
    for (const [id, value] of Object.entries(text)) void wrapper.get(`#${id}`).setValue(value)
    void wrapper.get('#date').setValue('2026-12-01')
    void wrapper.get('#notes').setValue('North facing')
    const newBuild = wrapper.findAll('.check').find((row) => row.text().includes('VAT-registered'))
    void newBuild?.get('input').setValue(true)
    await nextTick()
    expect(current()).toMatchObject({
      name: 'Flat',
      area: 'Claremont',
      rentSource: 'Agent',
      url: 'https://a.test',
      date: '2026-12-01',
      notes: 'North facing',
      isNewBuild: true,
    })
    expect(wrapper.get('h1').text()).toBe('Flat')
  })
  it('says that the sundries are an estimate, for the bond too when there is one', async () => {
    const wrapper = mountDetail('results')
    const sundries = () => wrapper.get('.sundries').text()
    expect(sundries()).toMatch(/R4\u00a0400 for sundries, which is an\s+estimate/)
    setOverride(current(), 'depositPct', 100)
    await nextTick()
    expect(sundries()).toContain('R2\u00a0200')
  })
  it('points to the assumptions while some are placeholders', async () => {
    const wrapper = mountDetail('results')
    expect(wrapper.get('.warning').text()).toContain('unsourced placeholder')
    expect(wrapper.get('.unsourced').text()).toContain('unsourced placeholder')
    await wrapper.get('.warning button').trigger('click')
    expect(wrapper.emitted('assumptions')).toHaveLength(1)
  })
  it('keeps the label and the link once every placeholder is accepted', () => {
    for (const key of unconfirmedSettings(current())) confirmSetting(key)
    const wrapper = mountDetail('results')
    expect(wrapper.get('.unsourced').text()).toContain('accepted, no source')
    expect(wrapper.find('.warning button').exists()).toBe(true)
  })
  it('writes a money field as a number', async () => {
    const wrapper = mountDetail()
    const label = wrapper.findAll('label').find((l) => l.text() === 'Asking price')
    await wrapper.get(`#${label?.attributes('for') ?? ''}`).setValue('950 000')
    expect(current().price).toBe(950_000)
  })
  it('writes location scores', async () => {
    const wrapper = mountDetail('scores')
    await wrapper.get('#score-area').setValue(4)
    const row = wrapper.findAll('.score').find((item) => item.find('#score-area').exists())
    await row?.get('input').setValue('Near the station')
    expect(current().scores.area).toEqual({ score: 4, note: 'Near the station' })
  })
  it('keeps the notes on each part of the area apart, without a location', async () => {
    const wrapper = mountDetail()
    const noteFor = async (tab: PropertyTab, text: string) => {
      await wrapper.setProps({ tab })
      const label = wrapper.findAll('label').find((item) => item.text().includes(text))
      return wrapper.get(`#${label?.attributes('for') ?? ''}`)
    }
    await (await noteFor('schools', 'checked with the schools')).setValue('In the feeder zone')
    await (await noteFor('transport', 'know about transport')).setValue('Taxis until 20:00')
    await (await noteFor('jobs', 'know about jobs')).setValue('Near the business park')
    await (await noteFor('safety', 'know about safety')).setValue('Active neighbourhood watch')
    await (await noteFor('water', 'know about water')).setValue('Has a borehole')
    await (
      await noteFor('municipal', 'know about services')
    ).setValue('Refuse is collected on Mondays')
    await (await noteFor('supply', 'know about supply')).setValue('Two new blocks next door')
    expect(current()).toMatchObject({
      schoolNotes: 'In the feeder zone',
      transportNotes: 'Taxis until 20:00',
      jobNotes: 'Near the business park',
      safetyNotes: 'Active neighbourhood watch',
      waterNotes: 'Has a borehole',
      municipalNotes: 'Refuse is collected on Mondays',
      supplyNotes: 'Two new blocks next door',
      notes: '',
    })
  })
  it('clears the saved place when removing the location', async () => {
    updateProperty(current(), { placeId: 'ChIJ1' })
    const wrapper = mountDetail()
    const change = wrapper.findAll('button').find((item) => item.text() === 'Remove location')
    await change?.trigger('click')
    expect(current().placeId).toBe('')
  })
  it('keeps what-if changes only when asked', async () => {
    const wrapper = mountDetail('results')
    const rent = wrapper.get('#what-if-rent')
    await rent.setValue(12_000)
    expect(current().rent).toBe(10_000)
    expect(wrapper.text()).toContain('Nothing is saved until you choose "Keep these".')

    await rent.setValue(10_000)
    expect(wrapper.text()).toContain('Move a slider to test a change')

    await rent.setValue(12_000)
    await wrapper.get('.button.primary').trigger('click')
    expect(current().rent).toBe(12_000)
  })
  it('fills a tab when it is first opened, then only hides it', async () => {
    const wrapper = mountDetail()
    const panel = () => wrapper.get<HTMLElement>('#panel-sales')
    expect(panel().text()).toBe('')
    await wrapper.get('#tab-sales').trigger('click')
    expect(panel().text()).toContain('Comparable sales')
    expect(panel().element.style.display).toBe('')
    expect(wrapper.get('#tab-sales').attributes('aria-selected')).toBe('true')
    await wrapper.get('#tab-property').trigger('click')
    expect(panel().text()).toContain('Comparable sales')
    expect(panel().element.style.display).toBe('none')
  })
  it('moves the focus between tabs with the keyboard, without opening them', async () => {
    const wrapper = mount(PropertyDetail, {
      props: { property: current() },
      attachTo: document.body,
    })
    await wrapper.get('#tab-property').trigger('keydown', { key: 'ArrowLeft' })
    expect(document.activeElement?.id).toBe('tab-overrides')
    expect(wrapper.get('#tab-property').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('#panel-overrides').text()).toBe('')
    await wrapper.get('#tab-overrides').trigger('keydown', { key: 'ArrowLeft', altKey: true })
    expect(document.activeElement?.id).toBe('tab-overrides')
    await wrapper.get('#tab-overrides').trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement?.id).toBe('tab-property')
    expect(wrapper.get('#tab-property').attributes('aria-selected')).toBe('true')
    wrapper.unmount()
  })
  it('has a loan tab only for a trust', async () => {
    setOverride(current(), 'owner', 'trust')
    const wrapper = mountDetail('loan')
    expect(wrapper.get('#panel-loan').text()).toContain('Loan from the individual')
    setOverride(current(), 'owner', 'personal')
    await nextTick()
    expect(wrapper.find('#tab-loan').exists()).toBe(false)
    expect(wrapper.get('#tab-property').attributes('aria-selected')).toBe('true')
  })
  it('asks for the price and rent, and for a location, on the tabs that need them', async () => {
    updateProperty(current(), { price: null })
    const wrapper = mount(PropertyDetail, {
      props: { property: current(), tab: 'years' },
      attachTo: document.body,
    })
    expect(wrapper.get('#panel-years').text()).toContain('Fill in the asking price and rent')
    await wrapper.setProps({ tab: 'schools' })
    expect(wrapper.text()).toContain('Choose a location')
    const button = wrapper.findAll('button').find((item) => item.text() === 'Go to the location')
    await button?.trigger('click')
    expect(wrapper.emitted('update:tab')).toEqual([['property']])
    expect(document.activeElement?.id).toBe('tab-property')
    wrapper.unmount()
  })
})
