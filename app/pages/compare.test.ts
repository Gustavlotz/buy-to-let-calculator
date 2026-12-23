// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addProperty, doc, updateCheck, updateProperty } from '../model/store'
import ComparePage from './compare.vue'

vi.stubGlobal('definePageMeta', vi.fn<() => void>())

/** A higher rent on the same price gives a better return. */
function addDeals(rents: Record<string, number>): void {
  for (const [name, rent] of Object.entries(rents)) {
    addProperty()
    updateProperty(doc.value.properties.at(-1)!, { name, price: 1_000_000, rent })
  }
}
const mountPage = () => mount(ComparePage)
const columnsOf = (wrapper: ReturnType<typeof mountPage>) =>
  wrapper.findAll('thead .name').map((name) => name.text())

describe('compare page', () => {
  beforeEach(() => {
    doc.value.properties = []
  })

  it('leaves out properties without a price and rent', () => {
    addProperty()
    expect(mountPage().text()).toContain('Properties appear here once')
  })
  it('puts the best return first, or keeps the order of the list', async () => {
    addDeals({ Low: 8_000, High: 14_000, Middle: 11_000 })
    const wrapper = mountPage()
    expect(columnsOf(wrapper)).toEqual(['High', 'Middle', 'Low'])
    await wrapper.get('#sort').setValue('list')
    expect(columnsOf(wrapper)).toEqual(['Low', 'High', 'Middle'])
  })
  it('shows the overall verdict, open checks and concerns', () => {
    addDeals({ Flat: 14_000 })
    updateCheck(doc.value.properties[0]!, 'inspection', { status: 'concern' })
    const cells = mountPage()
      .findAll('tbody tr')
      .slice(0, 4)
      .map((row) => row.get('td').text())
    expect(cells[0]).toMatch(
      /^\? Incomplete\s*Missing: levies, rates and taxes,.*14 essential checks$/,
    )
    expect(cells[1]).toContain('Attorney sundries are an estimate')
    expect(cells.slice(2)).toEqual(['21 (14 essential)', '1'])
  })
  it('shows at most five, and another only after one is unticked', async () => {
    addDeals({ A: 9_000, B: 9_000, C: 9_000, D: 9_000, E: 9_000, F: 9_000 })
    const wrapper = mountPage()
    await wrapper.get('#sort').setValue('list')
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect(columnsOf(wrapper)).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(boxes[5]!.attributes('disabled')).toBeDefined()

    await boxes[0]!.trigger('change')
    await boxes[5]!.trigger('change')
    expect(columnsOf(wrapper)).toEqual(['B', 'C', 'D', 'E', 'F'])
    await Promise.all(boxes.slice(1).map((box) => box.trigger('change')))
    expect(wrapper.text()).toContain('Tick at least one property')
  })
})
