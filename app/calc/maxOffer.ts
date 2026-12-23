import { presentValue } from './irr'
import { project } from './projection'
import type { Assumptions, Deal } from './types'

/**
 * Highest price, to the R1 000 below, whose property return meets the hurdle.
 * The property keeps its market value, or else the asking price, so a lower
 * offer is a real saving and does not shrink the sale price. Null when no price works.
 */
export function maxOffer(deal: Deal, a: Assumptions): number | null {
  const marketValue = deal.marketValue ?? deal.price
  const meetsHurdle = (price: number): boolean =>
    presentValue(project({ ...deal, price, marketValue }, a).propertyFlows, a.hurdlePct / 100) >= 0

  let low = 1_000
  if (!meetsHurdle(low)) return null
  let high = marketValue * 2
  while (meetsHurdle(high)) {
    low = high
    high *= 2
    if (high > marketValue * 1_000) return null
  }
  while (high - low > 500) {
    const middle = (low + high) / 2
    if (meetsHurdle(middle)) low = middle
    else high = middle
  }
  return Math.floor(low / 1_000) * 1_000
}
