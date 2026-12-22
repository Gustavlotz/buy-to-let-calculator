// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { parseDocument } from './document'
import { addProperty, doc, setOverride, updateProperty, updateScore } from './store'

const STORAGE_KEY = 'rental-property-calculator'
const saved = () => parseDocument(localStorage.getItem(STORAGE_KEY) ?? '').properties[0]!

describe('store', () => {
  beforeEach(() => {
    doc.value.properties = []
    addProperty()
  })

  it('saves a changed field', async () => {
    updateProperty(doc.value.properties[0]!, { name: 'Flat', price: 900_000 })
    await nextTick()
    expect(saved()).toMatchObject({ name: 'Flat', price: 900_000 })
  })
  it('changes one part of a score and keeps the other', async () => {
    updateScore(doc.value.properties[0]!, 'area', { score: 4 })
    updateScore(doc.value.properties[0]!, 'area', { note: 'Near the station' })
    await nextTick()
    expect(saved().scores.area).toEqual({ score: 4, note: 'Near the station' })
  })
  it('sets an override, then returns to the shared assumption', async () => {
    const property = doc.value.properties[0]!
    setOverride(property, 'depositPct', 20)
    setOverride(property, 'bondRatePct', 11)
    setOverride(property, 'depositPct', undefined)
    await nextTick()
    expect(saved().overrides).toEqual({ bondRatePct: 11 })
  })
})
