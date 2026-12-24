import { describe, expect, it } from 'vitest'
import { formatCount, formatInput, formatRand, formatShortRand, parseNumber } from '../format'
import { CHECK_KEYS, emptyChecklist } from './checklist'
import { copyProperty, emptyDocument, emptyProperty, parseDocument, toDeal } from './document'
import { DEFAULT_ASSUMPTIONS, SETTINGS } from './fields'

const roundTrip = (value: unknown) => parseDocument(JSON.stringify(value))

describe('saved document', () => {
  it('survives saving and loading unchanged', () => {
    const doc = emptyDocument()
    const property = {
      ...emptyProperty(),
      name: 'Flat',
      placeId: 'ChIJ1',
      schoolNotes: 'In the feeder zone',
      transportNotes: 'Taxis until 20:00',
      jobNotes: 'Near the business park',
      safetyNotes: 'Active neighbourhood watch',
      policeStation: 'Claremont',
      waterNotes: 'Has a borehole',
      municipalNotes: 'Refuse is collected on Mondays',
      supplyNotes: 'Two new blocks next door',
      supplyChecks: {
        toLet: { value: 12, checkedOn: '2026-12-23' },
        daysToLet: { value: 30, checkedOn: '2026-12-22' },
        forSale: { value: null, checkedOn: '' },
      },
      price: 950_000,
      rent: 9_500,
      size: 48.5,
      useSalesValue: true,
      comparableSales: [
        {
          id: 'sale1',
          price: 900_000,
          size: 47,
          date: '2026-05-04',
          sameComplex: true,
          source: 'Deeds Office',
        },
      ],
    }
    property.overrides = { depositPct: 20, owner: 'personal' }
    property.scores.area = { score: 4, note: 'Near the station' }
    property.noBodyCorporate = true
    property.checklist.levyArrears.status = 'concern'
    property.checklist.inspection = {
      status: 'concern',
      note: 'Damp in the bathroom',
      source: 'Home inspector',
      checkedOn: '2026-12-20',
      cost: 3_500,
    }
    doc.properties.push(property)
    doc.confirmed = ['depositPct']
    doc.destinations = [{ placeId: 'ChIJ2', name: 'Work' }]
    expect(roundTrip(doc)).toEqual(doc)
  })
  it('has one setting for every assumption, with a valid default', () => {
    const names = Object.keys(DEFAULT_ASSUMPTIONS)
    expect(SETTINGS).toHaveLength(names.length)
    expect(new Set<string>(SETTINGS.map((s) => s.key))).toEqual(new Set(names))
    expect(roundTrip(emptyDocument()).assumptions).toEqual(DEFAULT_ASSUMPTIONS)
  })
  it.each([
    ['text that is not JSON', 'nope'],
    ['another schema version', { ...emptyDocument(), schemaVersion: 2 }],
    ['missing properties', { ...emptyDocument(), properties: undefined }],
    ['a number out of range', { ...emptyDocument(), assumptions: { depositPct: 150 } }],
    ['text for a number', { ...emptyDocument(), properties: [{ price: '950000' }] }],
    [
      'a supply count that is not whole',
      { ...emptyDocument(), properties: [{ supplyChecks: { toLet: { value: 1.5 } } }] },
    ],
    [
      'a body corporate option that is not true or false',
      { ...emptyDocument(), properties: [{ noBodyCorporate: 'yes' }] },
    ],
    [
      'an unknown check status',
      { ...emptyDocument(), properties: [{ checklist: { safety: { status: 'maybe' } } }] },
    ],
    [
      'a negative check cost',
      { ...emptyDocument(), properties: [{ checklist: { safety: { cost: -1 } } }] },
    ],
    [
      'sales that are not a list',
      { ...emptyDocument(), properties: [{ comparableSales: 'none' }] },
    ],
    [
      'a sale without a floor',
      { ...emptyDocument(), properties: [{ comparableSales: [{ size: 0 }] }] },
    ],
    ['destinations that are not a list', { ...emptyDocument(), destinations: 'Work' }],
    ['an unknown choice', { ...emptyDocument(), assumptions: { owner: 'company' } }],
  ])('rejects %s', (_, value) => {
    expect(() => parseDocument(typeof value === 'string' ? value : JSON.stringify(value))).toThrow()
  })
  it.each(['yesterday', '2026-13-45', '2026-02-30', 5])(
    'keeps a supply count but drops the date %s',
    (checkedOn) => {
      const property = { supplyChecks: { toLet: { value: 12, checkedOn } } }
      const { properties } = roundTrip({ ...emptyDocument(), properties: [property] })
      expect(properties[0]?.supplyChecks.toLet).toEqual({ value: 12, checkedOn: '' })
    },
  )
  it('loads files saved before properties had a location or area notes', () => {
    const {
      placeId: _,
      schoolNotes: _s,
      transportNotes: _t,
      jobNotes: _j,
      safetyNotes: _n,
      policeStation: _p,
      waterNotes: _w,
      municipalNotes: _m,
      supplyNotes: _supply,
      supplyChecks: _checks,
      ...old
    } = emptyProperty()
    const { properties } = roundTrip({ ...emptyDocument(), properties: [old] })
    expect(properties).toMatchObject([
      {
        placeId: '',
        schoolNotes: '',
        transportNotes: '',
        jobNotes: '',
        safetyNotes: '',
        policeStation: '',
        waterNotes: '',
        municipalNotes: '',
        supplyNotes: '',
        supplyChecks: emptyProperty().supplyChecks,
      },
    ])
  })
  it('starts every check as not checked in files saved before there was a checklist', () => {
    const {
      checklist: _,
      noBodyCorporate: _option,
      ...old
    } = {
      ...emptyProperty(),
      name: 'Flat',
      price: 950_000,
    }
    const { properties } = roundTrip({ ...emptyDocument(), properties: [old] })
    expect(properties[0]).toMatchObject({ name: 'Flat', price: 950_000, noBodyCorporate: false })
    expect(Object.values(properties[0]!.checklist).map(({ status }) => status)).toEqual(
      CHECK_KEYS.map(() => 'unchecked'),
    )
  })
  it('loads files saved before there were comparable sales', () => {
    const { size: _size, comparableSales: _s, useSalesValue: _u, ...old } = emptyProperty()
    const { properties } = roundTrip({ ...emptyDocument(), properties: [old] })
    expect(properties[0]).toMatchObject({ size: null, comparableSales: [], useSalesValue: false })
  })
  it('keeps missing sale figures blank and gives repeated sales their own ID', () => {
    const property = { comparableSales: [{ id: 'a' }, { id: 'a', date: 'May' }, {}] }
    const { properties } = roundTrip({ ...emptyDocument(), properties: [property] })
    const sales = properties[0]!.comparableSales
    expect(sales[1]).toMatchObject({ price: null, size: null, date: '', sameComplex: false })
    expect(sales[0]!.id).toBe('a')
    expect(new Set(sales.map(({ id }) => id)).size).toBe(3)
    expect(sales.every(({ id }) => id)).toBe(true)
  })
  it('fills in checks that a file does not have', () => {
    const property = { checklist: { safety: { status: 'ok' } } }
    const { properties } = roundTrip({ ...emptyDocument(), properties: [property] })
    expect(properties[0]?.checklist).toEqual({
      ...emptyChecklist(),
      safety: { status: 'ok', note: '', source: '', checkedOn: '', cost: null },
    })
  })
  it('loads files saved when the fees could come from Property24', () => {
    const old = { tariffSource: 'property24' }
    const doc = {
      ...emptyDocument(),
      assumptions: { ...DEFAULT_ASSUMPTIONS, ...old },
      confirmed: ['tariffSource'],
      properties: [{ ...emptyProperty(), overrides: { ...old, depositPct: 20 } }],
    }
    const { assumptions, confirmed, properties } = roundTrip(doc)
    expect(assumptions).toEqual(DEFAULT_ASSUMPTIONS)
    expect(confirmed).toEqual([])
    expect(properties[0]?.overrides).toEqual({ depositPct: 20 })
  })
  it('keeps the sources of known settings, and loads files saved before there were any', () => {
    const defaultSources = { depositPct: 'Bank quote', vacancyPct: 5, other: 'Unknown' }
    expect(roundTrip({ ...emptyDocument(), defaultSources }).defaultSources).toEqual({
      depositPct: 'Bank quote',
    })
    expect(roundTrip({ ...emptyDocument(), defaultSources: undefined }).defaultSources).toEqual({})
  })
  it('loads files saved before there were destinations', () => {
    expect(roundTrip({ ...emptyDocument(), destinations: undefined }).destinations).toEqual([])
  })
  it('keeps one destination for each place', () => {
    const destinations = [{ placeId: 'a', name: 'Old' }, { placeId: 'a' }, { name: 'No place' }]
    expect(roundTrip({ ...emptyDocument(), destinations }).destinations).toEqual([
      { placeId: 'a', name: 'Unnamed' },
    ])
  })
  it('keeps at most five destinations, because each one is billed', () => {
    const destinations = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ placeId: id, name: id }))
    expect(roundTrip({ ...emptyDocument(), destinations }).destinations).toHaveLength(5)
  })
  it('gives repeated ids a new id', () => {
    const property = emptyProperty()
    const { properties } = roundTrip({ ...emptyDocument(), properties: [property, property] })
    expect(properties[0]!.id).not.toBe(properties[1]!.id)
  })
  it('copies a property without sharing its overrides', () => {
    const property = emptyProperty()
    const copy = copyProperty(property)
    copy.overrides.depositPct = 50
    expect(property.overrides).toEqual({})
    expect(copy.id).not.toBe(property.id)
  })
  it('waits for the price and rent', () => {
    expect(toDeal({ ...emptyProperty(), price: 1 })).toBeNull()
    expect(toDeal({ ...emptyProperty(), price: 1, rent: 0 })).toMatchObject({ levies: 0 })
  })
})

describe('numbers', () => {
  it.each([
    ['950 000', 950_000],
    ['R950,000', 950_000],
    ['10,75', 10.75],
    ['10.75%', 10.75],
    ['-5', -5],
    ['', null],
    ['abc', Number.NaN],
  ])('reads "%s"', (text, value) => {
    expect(parseNumber(text)).toEqual(value)
  })
  it('writes them the South African way', () => {
    expect(formatRand(-1234567.4)).toBe('−R1\u00a0234\u00a0567')
    expect(formatRand(-0.2)).toBe('R0')
    expect(formatShortRand(-1_250_000)).toBe('−R1,25m')
    expect(formatCount(326_578)).toBe('326\u00a0600')
    expect([10.75, 8.5, -5, 100, null].map((value) => formatInput(value))).toEqual([
      '10,75',
      '8,5',
      '-5',
      '100',
      '',
    ])
  })
})

const {
  vacancyPct: _v,
  maintenancePct: _m,
  levyAllowancePct: _l,
  ...sharedWithOldFiles
} = DEFAULT_ASSUMPTIONS
/** The defaults of a file saved before running costs were percentages. */
const oldAssumptions = {
  ...sharedWithOldFiles,
  occupancyPct: 92,
  maintenance: 500,
  repairAllowance: 300,
  levyAllowance: 200,
  levyDeductible: false,
  rentGrowthPct: 5,
  costGrowthPct: 6,
  valueGrowthPct: 5,
  holdingYears: 10,
  distributedPct: 0,
  trustSetupCost: 10_000,
}
const load = (assumptions: object, overrides: object = {}, others: object = {}) =>
  roundTrip({
    ...emptyDocument(),
    assumptions,
    properties: [{ ...emptyProperty(), rent: 10_000, levies: 1_000, overrides }],
    ...others,
  })

describe('files from before running costs were percentages', () => {
  it('takes the new defaults where the old ones were unchanged', () => {
    const { assumptions, properties } = load(oldAssumptions)
    expect(assumptions).toEqual(DEFAULT_ASSUMPTIONS)
    expect(properties[0]!.overrides).toEqual({})
  })
  it('keeps the figures that the owner entered', () => {
    const entered = { rentGrowthPct: 4, distributedPct: 50, trustSetupCost: 3_000 }
    const { assumptions } = load({ ...oldAssumptions, ...entered, occupancyPct: 87.7 })
    expect(assumptions).toMatchObject({ ...entered, vacancyPct: 12.3 })
  })
  it('turns entered amounts into a percentage for each property', () => {
    const { properties } = load(
      { ...oldAssumptions, maintenance: 900 },
      { occupancyPct: 95, levyAllowance: 50 },
    )
    expect(properties[0]!.overrides).toEqual({
      vacancyPct: 5,
      maintenancePct: 12,
      levyAllowancePct: 5,
    })
  })
  it('moves the accepted vacancy and its source', () => {
    const { confirmed, defaultSources } = load(
      oldAssumptions,
      {},
      { confirmed: ['occupancyPct'], defaultSources: { occupancyPct: 'Agent' } },
    )
    expect(confirmed).toEqual(['vacancyPct'])
    expect(defaultSources).toEqual({ vacancyPct: 'Agent' })
  })
  it("does not count the current official rate as the owner's own", () => {
    const file = { confirmed: ['bondRatePct', 'depositPct'] }
    expect(load({ ...oldAssumptions, bondRatePct: 10.75 }, {}, file).confirmed).toEqual([
      'depositPct',
    ])
    expect(load({ ...oldAssumptions, bondRatePct: 10.25 }, {}, file).confirmed).toHaveLength(2)
  })
  it('moves an entered value growth from the stress cases to the assumptions', () => {
    const { rules } = emptyDocument()
    const stress = {
      best: { ...rules.stress.best, valueGrowthPct: 8 },
      bad: { ...rules.stress.bad, valueGrowthPct: 0 },
    }
    const saved = load(oldAssumptions, {}, { rules: { ...rules, stress } })
    expect(saved.assumptions).toMatchObject({ valueGrowthGoodPct: 8, valueGrowthBadPct: 2 })
    expect(saved.confirmed).toEqual(['valueGrowthGoodPct'])
    expect(saved.rules.stress).toEqual(rules.stress)
  })
  it.each([120, null, '92'])('rejects an occupancy of %s', (occupancyPct) => {
    expect(() => load({ ...oldAssumptions, occupancyPct })).toThrow()
  })
  it('rejects properties and overrides that are not objects', () => {
    expect(() => load(oldAssumptions, [])).toThrow()
    expect(() => load(oldAssumptions, {}, { properties: [[]] })).toThrow()
    expect(() => load(oldAssumptions, {}, { assumptions: undefined })).toThrow()
  })
  it('keeps the figures of a property when the shared ones are missing', () => {
    const { overrides } = load({}, { occupancyPct: 80, maintenance: 1_500 }).properties[0]!
    expect(overrides).toEqual({ vacancyPct: 20, maintenancePct: 18 })
  })
})

describe('only one placement fee', () => {
  const { placementPct: _new, ...beforeShare } = oldAssumptions

  it('takes the average share in files from before it was one', () => {
    expect(load(beforeShare).assumptions).toMatchObject({ placementPct: 7.3, placementFee: 0 })
  })
  it('keeps a fixed fee that the owner entered', () => {
    const fee = { placementFee: 5_000 }
    const expected = { placementFee: 5_000, placementPct: 0 }
    expect(load({ ...beforeShare, ...fee }).assumptions).toMatchObject(expected)
    expect(load({ ...DEFAULT_ASSUMPTIONS, ...fee }).assumptions).toMatchObject(expected)
    expect(load(DEFAULT_ASSUMPTIONS, fee).properties[0]!.overrides).toEqual(expected)
  })
  it('keeps the share for a property that had no fixed fee', () => {
    const { overrides } = load({ ...oldAssumptions, placementFee: 1_000 }, { placementFee: 0 })
      .properties[0]!
    expect(overrides).toEqual({ placementPct: 7.3, placementFee: 0 })
  })
  it('keeps the fee of one property from before it was a share', () => {
    const { overrides } = load(beforeShare, { placementFee: 0 }).properties[0]!
    expect(overrides).toEqual({ placementFee: 0, placementPct: 0 })
  })
  it('drops the shared fixed fee for a property with its own share', () => {
    const { overrides } = load(DEFAULT_ASSUMPTIONS, { placementPct: 5 }).properties[0]!
    expect(overrides).toEqual({ placementPct: 5, placementFee: 0 })
  })
})
