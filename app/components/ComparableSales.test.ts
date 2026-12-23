// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDocument, emptySale } from '../model/document'
import { addProperty, doc, updateProperty } from '../model/store'
import ComparableSales from './ComparableSales.vue'

const current = () => doc.value.properties[0]!
const mountSales = () => mount(ComparableSales, { props: { property: current() } })
type Wrapper = ReturnType<typeof mountSales>
const plain = (text: string) => text.replaceAll('\u00a0', ' ').replaceAll(/\s+/g, ' ')
const summary = (wrapper: Wrapper) => plain(wrapper.get('output').text())
const addSales = (...prices: number[]) => {
  updateProperty(current(), {
    comparableSales: prices.map((price) => ({
      ...emptySale(),
      price,
      size: 50,
      date: '2026-01-15',
    })),
  })
}

describe('ComparableSales', () => {
  beforeEach(() => {
    doc.value = emptyDocument()
    addProperty()
    updateProperty(current(), { price: 1_200_000, size: 60 })
  })

  it('saves every part of a sale', async () => {
    const wrapper = mountSales()
    await wrapper.get('.actions button').trigger('click')
    expect(wrapper.get('.sale').text()).toContain('Not counted yet.')
    const [price, size] = wrapper.findAll('.sale input[inputmode="decimal"]')
    await price!.setValue('950 000')
    await size!.setValue('47,5')
    const { id } = current().comparableSales[0]!
    await wrapper.get(`[id="${id}-date"]`).setValue('2026-01-15')
    await wrapper.get(`[id="${id}-complex"]`).setValue('yes')
    expect(wrapper.get('.sale').text()).toContain('No source.')
    await wrapper.get(`[id="${id}-source"]`).setValue('Agent')
    expect(current().comparableSales).toEqual([
      { id, price: 950_000, size: 47.5, date: '2026-01-15', sameComplex: true, source: 'Agent' },
    ])
    expect(wrapper.get('.sale').text()).not.toMatch(/Not counted|No source/)
  })
  it('removes the chosen sale and keeps the others', async () => {
    addSales(500_000, 600_000, 700_000)
    const wrapper = mountSales()
    await wrapper.findAll('.sale')[1]!.get('button').trigger('click')
    expect(current().comparableSales.map(({ price }) => price)).toEqual([500_000, 700_000])
    const shown = wrapper.findAll('.sale').map((row) => row.get('input').element.value)
    expect(shown.map((text) => plain(text))).toEqual(['500 000', '700 000'])
  })
  it('moves the focus on when a sale is removed', async () => {
    addSales(500_000, 600_000)
    const wrapper = mount(ComparableSales, {
      props: { property: current() },
      attachTo: document.body,
    })
    const removeFirst = async () => {
      await wrapper.get('.sale button').trigger('click')
      await nextTick()
    }
    await removeFirst()
    expect(document.activeElement).toBe(wrapper.get('.sale button').element)
    await removeFirst()
    expect(document.activeElement).toBe(wrapper.get('.actions button').element)
    wrapper.unmount()
  })
  it('gives no figures with fewer than three sales', () => {
    addSales(500_000, 600_000)
    const wrapper = mountSales()
    expect(summary(wrapper)).toContain('Not enough evidence: 2 of 3 sales')
    expect(summary(wrapper)).not.toContain('Median')
    expect(wrapper.get('.offer').text()).toContain('there is not enough evidence')
  })
  it.each([
    [1_200_000, '20,0% above the median and above the range'],
    [1_050_000, '5,0% above the median and within the range'],
    [1_000_020, 'equal to the median and within the range'],
    [900_000, '10,0% below the median and within the range'],
    [600_000, '40,0% below the median and below the range'],
  ])('compares an asking price of %d', (price, text) => {
    updateProperty(current(), { price })
    addSales(750_000, 833_350, 900_000)
    expect(summary(mountSales())).toContain('Range: R15 000 to R18 000 per m²')
    expect(summary(mountSales())).toContain(text)
  })
  it('asks for the floor size when it is missing', async () => {
    updateProperty(current(), { size: null })
    addSales(750_000, 800_000, 900_000)
    const wrapper = mountSales()
    expect(summary(wrapper)).toContain('Fill in the asking price and floor size')
    expect(wrapper.get('.offer').text()).toContain('the floor size is missing')
    updateProperty(current(), { size: 60 })
    await nextTick()
    expect(plain(wrapper.get('.offer').text())).toContain('market value of R960 000')
  })
  it('saves the choice for the maximum offer', async () => {
    const wrapper = mountSales()
    await wrapper.get('#use-sales-value').setValue(true)
    expect(current().useSalesValue).toBe(true)
  })
})
