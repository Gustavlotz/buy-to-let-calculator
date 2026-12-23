// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDocument, emptyProperty } from '../model/document'
import { agentEmailLink, draft } from '../model/screening'
import { analyseProperty, doc, setOverride, updateProperty } from '../model/store'
import ScreenPage from './screen.vue'

const navigateTo = vi.fn<(to: string) => void>()
const mountPage = () =>
  mount(ScreenPage, {
    global: { mocks: { navigateTo }, stubs: { NuxtLink: { template: '<a><slot /></a>' } } },
  })
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replaceAll(/\s+/g, ' ')
const result = (wrapper: ReturnType<typeof mountPage>) =>
  plain(wrapper.get('[aria-label="Result"]').text())
const fill = () => {
  updateProperty(draft.value, { price: 1_000_000, rent: 10_000, levies: 1_500, rates: 700 })
}

describe('quick screen', () => {
  beforeEach(() => {
    navigateTo.mockReset()
    doc.value = emptyDocument()
    draft.value = emptyProperty()
  })

  it('shows no figures without a price and rent', () => {
    expect(result(mountPage())).toContain('Fill in the asking price and rent to see the result.')
    expect(mountPage().find('.figure').exists()).toBe(false)
  })
  it('names blank costs and the rules that are not set', async () => {
    updateProperty(draft.value, { price: 1_000_000, rent: 10_000 })
    const wrapper = mountPage()
    expect(result(wrapper)).toContain('Not counted: levies, rates and taxes.')
    expect(result(wrapper)).toContain('The verdict also needs: cash available (rules)')
    expect(result(wrapper)).toContain('Incomplete')
    updateProperty(draft.value, { levies: 0, rates: 0 })
    await nextTick()
    expect(result(wrapper)).not.toContain('Not counted')
  })
  it('shows the monthly cash flow and the bad year of the normal calculation', () => {
    fill()
    const { base, bad } = analyseProperty(draft.value)!.scenarios
    const figures = mountPage().findAll('.figure')
    const amounts = figures.map((figure) =>
      Number(
        figure
          .text()
          .replaceAll(/[^\d\u2212]/g, '')
          .replace('\u2212', '-'),
      ),
    )
    expect(amounts).toEqual([
      Math.round(base.years[0]!.cashBeforeTax / 12),
      Math.round(bad.years[0]!.cashBeforeTax),
    ])
  })
  it('labels the average fees and takes a manual figure for this property only', async () => {
    fill()
    const wrapper = mountPage()
    const labels = wrapper.findAll('label').map((label) => label.text())
    const field = (name: string) => wrapper.findAll('.field')[labels.indexOf(name)]!
    const placement = field('Placement fee, before VAT')
    expect(placement.text()).toContain('7,3% is a PayProp average, not a quote')
    expect(field('Management commission, before VAT').text()).toContain(
      'PayProp average, not a quote',
    )
    expect(placement.get('input').attributes('placeholder')).toBe('7,3')
    await placement.get('input').setValue('0')
    expect(draft.value.overrides).toEqual({ placementPct: 0 })
    expect(doc.value.assumptions.placementPct).toBe(7.3)
  })
  it('saves the property only when asked, and then starts again', async () => {
    fill()
    setOverride(draft.value, 'depositPct', 20)
    const { id } = draft.value
    const wrapper = mountPage()
    expect(doc.value.properties).toEqual([])
    await wrapper.get('.button.primary').trigger('click')
    expect(doc.value.properties).toMatchObject([
      { id, price: 1_000_000, overrides: { depositPct: 20 } },
    ])
    expect(navigateTo).toHaveBeenCalledWith(`/properties/${id}`)
    expect(draft.value.price).toBeNull()
    expect(draft.value.id).not.toBe(id)
  })
  it('clears the draft without saving it', async () => {
    fill()
    setOverride(draft.value, 'depositPct', 20)
    const wrapper = mountPage()
    const clear = wrapper.findAll('button').find((button) => button.text() === 'Clear')!
    await clear.trigger('click')
    expect(draft.value).toMatchObject({ price: null, rent: null, overrides: {} })
    expect(doc.value.properties).toEqual([])
    expect(wrapper.find('.figure').exists()).toBe(false)
  })
  it('announces the verdict and cash flow in one short line', async () => {
    const wrapper = mountPage()
    const summary = () => plain(wrapper.get('output').text())
    expect(summary()).toBe('')
    fill()
    await nextTick()
    expect(summary()).toMatch(/^Incomplete\. Cash flow per month: \S*R[\d ]+$/)
  })
  it('drafts an email without a recipient that asks for every figure', () => {
    const link = agentEmailLink({ ...emptyProperty(), name: ' Flat 1 & 2 ' })
    const [address, query] = link.split('?')
    expect(address).toBe('mailto:')
    const params = new URLSearchParams(query)
    expect(params.get('subject')).toBe('Rental figures for Flat 1 & 2')
    for (const item of ['Rent:', 'Levies:', 'Rates and taxes:', 'Management fees:', 'VAT']) {
      expect(params.get('body')).toContain(item)
    }
    expect(agentEmailLink(emptyProperty())).toContain('one%20of%20your%20properties')
  })
})
