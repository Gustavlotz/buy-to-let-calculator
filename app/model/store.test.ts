// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { ESSENTIAL_KEYS, emptyChecklist } from './checklist'
import { emptyDocument, emptySale, parseDocument } from './document'
import { METRICS } from './metrics'
import {
  acceptedWithoutSource,
  addDestination,
  addProperty,
  analyseProperty,
  confirmSetting,
  describeUnsourced,
  doc,
  exportDocument,
  importDocument,
  removeDestination,
  reviewProperty,
  setAssumption,
  setDefaultSource,
  setOverride,
  unconfirmedSettings,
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

describe('placement fee', () => {
  beforeEach(() => {
    doc.value = emptyDocument()
    addProperty()
  })

  it('sets the other fee to 0 when one is entered', () => {
    setAssumption('placementFee', 5_000)
    expect(doc.value.assumptions).toMatchObject({ placementFee: 5_000, placementPct: 0 })
    setAssumption('placementPct', 6)
    expect(doc.value.assumptions).toMatchObject({ placementFee: 0, placementPct: 6 })
    setAssumption('placementFee', 0)
    expect(doc.value.assumptions.placementPct).toBe(6)
  })
  it('does the same for one property, and resets both together', () => {
    const property = doc.value.properties[0]!
    setOverride(property, 'placementFee', 5_000)
    expect(property.overrides).toEqual({ placementFee: 5_000, placementPct: 0 })
    setOverride(property, 'placementPct', 6)
    expect(property.overrides).toEqual({ placementFee: 0, placementPct: 6 })
    setOverride(property, 'placementPct', undefined)
    expect(property.overrides).toEqual({})
  })
})

describe('figures without a source', () => {
  beforeEach(() => {
    doc.value = emptyDocument()
    addProperty()
  })

  const describeFirst = () => describeUnsourced(doc.value.properties[0]!)

  const AVERAGE = 'PayProp average, not a quote: management commission and placement fee.'
  const BAD_CASE = 'The bad case uses unsourced default figures.'
  const SUNDRIES = `${BAD_CASE} ${AVERAGE} Attorney sundries are an estimate.`
  const acceptAll = () => {
    for (const key of unconfirmedSettings()) confirmSetting(key)
  }

  it('counts accepted defaults apart from the ones still waiting', () => {
    const [first, ...others] = unconfirmedSettings()
    const total = others.length + 1
    expect(describeFirst()).toBe(`${total} default assumptions: unsourced placeholder. ${SUNDRIES}`)
    confirmSetting(first!)
    expect(describeFirst()).toBe(
      `${total - 1} default assumptions: unsourced placeholder. 1 default assumption: accepted, no source. ${SUNDRIES}`,
    )
    acceptAll()
    expect(describeFirst()).toBe(`${total} default assumptions: accepted, no source. ${SUNDRIES}`)
  })
  it('keeps the label until the value changes or has a source', () => {
    acceptAll()
    const property = doc.value.properties[0]!
    const isLabelled = () => acceptedWithoutSource(property).includes('depositPct')
    const { depositPct } = doc.value.assumptions
    setAssumption('depositPct', depositPct)
    expect(isLabelled()).toBe(true)
    setAssumption('depositPct', depositPct + 5)
    expect(isLabelled()).toBe(false)
    setOverride(property, 'depositPct', depositPct)
    expect(isLabelled()).toBe(true)
    setOverride(property, 'depositPct', depositPct + 1)
    expect(isLabelled()).toBe(false)
    setOverride(property, 'depositPct', undefined)
    setAssumption('depositPct', depositPct)
    setDefaultSource('depositPct', ' ')
    expect(isLabelled()).toBe(true)
    setDefaultSource('depositPct', 'Bank quote')
    expect(isLabelled()).toBe(false)
  })
  it('names the average agent fees until both have an own figure', () => {
    const property = doc.value.properties[0]!
    setOverride(property, 'commissionPct', 10)
    expect(describeFirst()).toContain('PayProp average, not a quote: placement fee.')
    setAssumption('placementPct', 5)
    expect(describeFirst()).not.toContain('PayProp')
  })
  it('names the bad case until all its figures are changed, whatever the rules', () => {
    const { limits, stress } = doc.value.rules
    const { bad } = stress
    expect(describeFirst()).toContain(BAD_CASE)
    limits.mustSurviveBad = false
    Object.assign(bad, { rateChangePct: 4, emptyMonths: 2 })
    expect(describeFirst()).toContain(BAD_CASE)
    bad.specialLevy = 30_000
    expect(describeFirst()).not.toContain(BAD_CASE)
  })
})

describe('maximum offer from comparable sales', () => {
  it('changes only the offer, and only while chosen and supported', () => {
    doc.value = emptyDocument()
    addProperty()
    const property = doc.value.properties[0]!
    const sales = [1, 2, 3].map(() => ({
      ...emptySale(),
      price: 600_000,
      size: 50,
      date: '2026-01-15',
    }))
    updateProperty(property, { price: 1_000_000, rent: 9_000, size: 50, comparableSales: sales })
    const asking = analyseProperty(property)!
    expect(METRICS.maxOffer.basis(asking)).toBe('Based on the asking price')

    updateProperty(property, { useSalesValue: true })
    const { maxOffer, offerUsesSales, ...others } = analyseProperty(property)!
    expect(maxOffer).toBeLessThan(asking.maxOffer!)
    expect(asking).toMatchObject(others)
    expect(METRICS.maxOffer.basis({ maxOffer, offerUsesSales, ...others })).toBe(
      'Based on comparable sales',
    )

    const noSource = 'The maximum offer uses 3 sales without a source.'
    expect(describeUnsourced(property)).toContain(noSource)
    updateProperty(property, { useSalesValue: false })
    expect(describeUnsourced(property)).not.toContain('maximum offer')
    updateProperty(property, { useSalesValue: true })

    updateProperty(property, { comparableSales: sales.slice(1) })
    expect(analyseProperty(property)).toEqual(asking)
  })
})

describe('overall verdict', () => {
  const property = () => doc.value.properties[0]!
  const { limits } = emptyDocument().rules
  const review = () => reviewProperty(property())

  beforeEach(() => {
    doc.value.properties = []
    addProperty()
    updateProperty(property(), { price: 1_000_000, rent: 10_000, levies: 0, rates: 0 })
    for (const key of ESSENTIAL_KEYS) updateCheck(property(), key, { status: 'ok' })
    doc.value.rules.limits = { ...limits, availableCash: 5_000_000, maxMonthlyShortfall: 100_000 }
  })

  it('passes with every figure, limit and essential check done', () => {
    expect(review()).toMatchObject({ verdict: 'pass', missing: [] })
  })
  it.each([
    ['price', 'asking price'],
    ['rent', 'rent'],
    ['levies', 'levies'],
    ['rates', 'rates and taxes'],
  ] as const)('is incomplete without %s', (key, name) => {
    updateProperty(property(), { [key]: null })
    expect(review()).toMatchObject({ verdict: 'incomplete', missing: [name] })
  })
  it('gives the calculator no pass while levies or rates are blank', () => {
    const calculator = () => analyseProperty(property())?.verdict
    expect(calculator()).toBe('pass')
    updateProperty(property(), { levies: null })
    expect(calculator()).toBe('incomplete')
    updateProperty(property(), { levies: 0, rates: null })
    expect(calculator()).toBe('incomplete')
    doc.value.rules.limits.maxUpfront = 0
    expect(calculator()).toBe('fail')
  })
  it('passes without levies when there is no body corporate', () => {
    updateProperty(property(), { levies: null, noBodyCorporate: true })
    expect(review().verdict).toBe('pass')
    expect(analyseProperty(property())?.verdict).toBe('pass')
  })
  it('is incomplete with no rules, or with a rule that needs a limit', () => {
    doc.value.rules.limits = { ...limits, mustSurviveBad: false }
    expect(review()).toMatchObject({ verdict: 'incomplete', missing: ['at least one rule'] })
    doc.value.rules.limits = { ...limits, maxMonthlyShortfall: 100_000 }
    expect(review()).toMatchObject({ verdict: 'incomplete', missing: ['cash available (rules)'] })
  })
  it('fails on a failed rule or a deal-breaker, even with figures missing', () => {
    updateProperty(property(), { rates: null })
    doc.value.rules.limits.maxUpfront = 0
    expect(review().verdict).toBe('fail')
    doc.value.rules.limits.maxUpfront = null
    updateProperty(property(), { price: null })
    updateCheck(property(), 'safety', { status: 'dealBreaker' })
    expect(review().verdict).toBe('fail')
  })
})
