import type { Property } from './document'
import { localToday } from '../format'

/** One sale that the owner entered by hand. */
export interface ComparableSale {
  id: string
  price: number | null
  /** Floor size in m². */
  size: number | null
  /** The day it was sold, such as "2026-12-23", or ''. */
  date: string
  sameComplex: boolean
  source: string
}

/** With fewer sales than this there is no result. */
export const MIN_SALES = 3

/** Earlier dates are typing mistakes, such as the year 0026. */
export const FIRST_SALE_DATE = '1990-01-01'

type CountedSale = ComparableSale & { price: number; size: number }

/** A sale only counts with a price, a size and a believable date that is not in the future. */
export const isCounted = (sale: ComparableSale): sale is CountedSale =>
  sale.price !== null &&
  sale.size !== null &&
  sale.date >= FIRST_SALE_DATE &&
  sale.date <= localToday()

export interface SalesResult {
  /** Rand per m². */
  median: number
  low: number
  high: number
  firstDate: string
  lastDate: string
}
export interface SalesSummary {
  counted: number
  notCounted: number
  sameComplex: number
  withoutSource: number
  /** Null without enough evidence. */
  result: SalesResult | null
  /** The asking price per m², or null without a price or floor size. */
  asking: number | null
  /** The median times the floor size, or null when either is missing. */
  marketValue: number | null
}

function median(sorted: number[]): number {
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

function resultOf(sales: CountedSale[]): SalesResult | null {
  if (sales.length < MIN_SALES) return null
  const perM2 = sales.map(({ price, size }) => price / size).sort((a, b) => a - b)
  const dates = sales.map(({ date }) => date).sort((a, b) => a.localeCompare(b))
  return {
    median: median(perM2),
    low: perM2[0]!,
    high: perM2.at(-1)!,
    firstDate: dates[0]!,
    lastDate: dates.at(-1)!,
  }
}

export function summariseSales({ comparableSales, price, size }: Property): SalesSummary {
  const counted = comparableSales.filter((sale) => isCounted(sale))
  const result = resultOf(counted)
  return {
    counted: counted.length,
    notCounted: comparableSales.length - counted.length,
    sameComplex: counted.filter((sale) => sale.sameComplex).length,
    withoutSource: counted.filter(({ source }) => source.trim() === '').length,
    result,
    asking: price !== null && size !== null ? price / size : null,
    marketValue: result && size !== null ? result.median * size : null,
  }
}

/** The market value for the maximum offer, or undefined to use the asking price. */
export const offerMarketValue = (property: Property): number | undefined =>
  property.useSalesValue ? (summariseSales(property).marketValue ?? undefined) : undefined
