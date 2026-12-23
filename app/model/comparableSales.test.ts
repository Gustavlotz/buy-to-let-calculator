import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offerMarketValue, summariseSales, type ComparableSale } from './comparableSales'
import { emptyProperty, emptySale } from './document'

const sale = (perM2: number, changes: Partial<ComparableSale> = {}): ComparableSale => ({
  ...emptySale(),
  price: perM2 * 50,
  size: 50,
  date: '2026-06-01',
  source: 'Deeds Office',
  ...changes,
})
const withSales = (...comparableSales: ComparableSale[]) => ({
  ...emptyProperty(),
  price: 1_200_000,
  size: 60,
  useSalesValue: true,
  comparableSales,
})

describe('comparable sales', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-23T12:00:00'))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('gives the median, range and period of an odd number of sales', () => {
    const summary = summariseSales(
      withSales(
        sale(30_000, { date: '2026-03-01' }),
        sale(9_000, { date: '2025-01-31', sameComplex: true }),
        sale(18_000, { source: ' ' }),
      ),
    )
    expect(summary).toEqual({
      counted: 3,
      notCounted: 0,
      sameComplex: 1,
      withoutSource: 1,
      result: {
        median: 18_000,
        low: 9_000,
        high: 30_000,
        firstDate: '2025-01-31',
        lastDate: '2026-06-01',
      },
      asking: 20_000,
      marketValue: 1_080_000,
    })
  })
  it('takes the middle of the two middle sales of an even number', () => {
    const property = withSales(sale(10_000), sale(40_000), sale(16_000), sale(20_000))
    expect(summariseSales(property).result?.median).toBe(18_000)
  })
  it.each([
    ['price', { price: null }],
    ['size', { size: null }],
    ['date', { date: '' }],
    ['past date', { date: '2026-12-24' }],
    ['believable year', { date: '0026-01-15' }],
  ])('does not count a sale without a %s', (_, changes) => {
    const summary = summariseSales(withSales(sale(10_000), sale(11_000), sale(12_000, changes)))
    expect(summary).toMatchObject({ counted: 2, notCounted: 1, result: null, marketValue: null })
  })
  it('counts a sale of today', () => {
    expect(summariseSales(withSales(sale(1_000, { date: '2026-12-23' }))).counted).toBe(1)
  })
  it('compares nothing without a price or a floor size', () => {
    const property = withSales(sale(10_000), sale(11_000), sale(12_000))
    expect(summariseSales({ ...property, price: null }).asking).toBeNull()
    expect(summariseSales({ ...property, size: null })).toMatchObject({
      asking: null,
      marketValue: null,
      result: { median: 11_000 },
    })
  })
  it('gives the offer a value only when chosen and supported', () => {
    const property = withSales(sale(10_000), sale(11_000), sale(12_000))
    expect(offerMarketValue(property)).toBe(660_000)
    expect(offerMarketValue({ ...property, useSalesValue: false })).toBeUndefined()
    expect(offerMarketValue({ ...property, size: null })).toBeUndefined()
    expect(offerMarketValue(withSales(sale(10_000)))).toBeUndefined()
  })
})
