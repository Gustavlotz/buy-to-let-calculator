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
    doc.rules.stress.bad.valueGrowthPct = null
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
    const defaultSources = { depositPct: 'Bank quote', occupancyPct: 5, other: 'Unknown' }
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

describe('placement fee in files from before it was a share of rent', () => {
  const { placementPct: _new, ...oldAssumptions } = DEFAULT_ASSUMPTIONS
  const load = (assumptions: object, confirmed: string[] = [], overrides: object = {}) =>
    parseDocument(
      JSON.stringify({
        ...emptyDocument(),
        assumptions,
        confirmed,
        properties: [{ ...emptyProperty(), overrides }],
      }),
    )

  it('takes the new default when the old one was R0, even if accepted', () => {
    expect(load(oldAssumptions).assumptions.placementPct).toBe(7.3)
    expect(load(oldAssumptions, ['placementFee']).assumptions.placementPct).toBe(7.3)
  })
  it('keeps the results of a fee that the owner entered', () => {
    const entered = load({ ...oldAssumptions, placementFee: 5_000 }).assumptions
    expect(entered).toMatchObject({ placementFee: 5_000, placementPct: 0 })
  })
  it('keeps the fee of one property', () => {
    const [property] = load(oldAssumptions, [], { placementFee: 0 }).properties
    expect(property!.overrides).toEqual({ placementFee: 0, placementPct: 0 })
    expect(load(oldAssumptions).properties[0]!.overrides).toEqual({})
  })
  it('leaves new files as they are', () => {
    const saved = load({ ...DEFAULT_ASSUMPTIONS, placementFee: 100 }, ['placementFee'], {
      placementFee: 200,
    })
    expect(saved.assumptions.placementPct).toBe(7.3)
    expect(saved.properties[0]!.overrides).toEqual({ placementFee: 200 })
  })
})
