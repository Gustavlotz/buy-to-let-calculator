import { describe, expect, it } from 'vitest'
import { plain } from './testData'
import { monthlyFigures, upfrontCosts } from './yearOne'

/**
 * Totals shown by https://riskestate.com/buy-to-let-calculator on 2026-12-22.
 * The site adds up rounded rows, so its totals can differ by up to R1.
 * These will need new figures when the tariffs change.
 */
const shared = {
  ...plain,
  depositPct: 30,
  insurance: 400,
  // R400 of this is the site's maintenance, which is in rand there.
  otherMonthly: 600,
  commissionPct: 8,
  vacancyPct: 6,
}
const deals = [
  { price: 950_000, rent: 8_500, cash: -2_396, upfront: 351_448 },
  { price: 1_210_000, rent: 8_500, set: { depositPct: 10 }, cash: -6_701, upfront: 202_660 },
  { price: 1_650_000, rent: 13_500, set: { depositPct: 0 }, cash: -8_128, upfront: 107_050 },
  { price: 2_400_000, rent: 19_000, set: { depositPct: 20 }, cash: -6_175, upfront: 643_472 },
  {
    price: 3_100_000,
    rent: 21_000,
    set: { depositPct: 15, termYears: 30 },
    cash: -9_573,
    upfront: 707_802,
  },
  { price: 6_500_000, rent: 40_000, set: { depositPct: 50 }, cash: -1_754, upfront: 3_909_412 },
  {
    price: 480_000,
    rent: 5_200,
    set: { depositPct: 10, vacancyPct: 12 },
    cash: -3_131,
    upfront: 95_137,
  },
  { price: 1_800_000, rent: 14_000, isNewBuild: true, cash: -3_743, upfront: 628_974 },
  {
    price: 1_337_500,
    rent: 11_250,
    set: { depositPct: 12.5, bondRatePct: 11.35 },
    cash: -5_658,
    upfront: 252_673,
  },
  { price: 14_500_000, rent: 80_000, set: { depositPct: 100 }, cash: 65_382, upfront: 16_043_586 },
]

describe('reference calculator', () => {
  it.each(deals)(
    'matches at R$price',
    ({ price, rent, set, isNewBuild = false, cash, upfront }) => {
      const deal = { price, rent, levies: 0, rates: 1_900, isNewBuild }
      const assumptions = { ...shared, ...set }
      expect(Math.abs(monthlyFigures(deal, assumptions).cashFlow - cash)).toBeLessThanOrEqual(1)
      expect(Math.abs(upfrontCosts(deal, assumptions).total - upfront)).toBeLessThanOrEqual(1)
    },
  )
})
