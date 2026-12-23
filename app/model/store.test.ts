// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { emptyChecklist } from './checklist'
import { parseDocument } from './document'
import {
  addDestination,
  addProperty,
  doc,
  exportDocument,
  importDocument,
  removeDestination,
  setOverride,
  updateCheck,
  updateProperty,
  updateScore,
} from './store'

const STORAGE_KEY = 'rental-property-calculator'
const saved = () => parseDocument(localStorage.getItem(STORAGE_KEY) ?? '').properties[0]!

/** jsdom's files have no text(). */
const readText = (file: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.addEventListener('load', () => {
      resolve(reader.result as string)
    })
    reader.readAsText(file)
  })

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
  it('exports the checklist and imports it again', async () => {
    updateCheck(doc.value.properties[0]!, 'levyStatement', { status: 'concern', cost: 150 })
    updateCheck(doc.value.properties[0]!, 'levyStatement', { note: 'Two months behind' })
    const createObjectURL = vi.fn<(file: Blob) => string>(() => 'blob:export')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn<() => void>() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    exportDocument()

    doc.value.properties = []
    const exported = createObjectURL.mock.calls[0]![0]
    const file = Object.assign(new File([exported], 'export.json'), {
      text: () => readText(exported),
    })
    await expect(importDocument(file)).resolves.toBe(true)
    expect(doc.value.properties[0]?.checklist).toEqual({
      ...emptyChecklist(),
      levyStatement: {
        status: 'concern',
        note: 'Two months behind',
        source: '',
        checkedOn: '',
        cost: 150,
      },
    })
  })
  it('adds, renames and removes destinations', async () => {
    addDestination({ placeId: 'a', name: 'Work' })
    addDestination({ placeId: 'b', name: 'Campus' })
    addDestination({ placeId: 'a', name: 'Office' })
    removeDestination('b')
    await nextTick()
    const { destinations } = parseDocument(localStorage.getItem(STORAGE_KEY) ?? '')
    expect(destinations).toEqual([{ placeId: 'a', name: 'Office' }])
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
