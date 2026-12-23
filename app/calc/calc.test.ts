import { describe, expect, it } from 'vitest'
import { analyse, withGrowthOf } from './analyse'
import { irr, presentValue } from './irr'
import { maxOffer } from './maxOffer'
import { project, type Projection } from './projection'
import { checkRules, lowestReserve, verdictOf, type RuleLimits } from './rules'
import { donationsTax, taxPersonalProfit, taxTrustProfit } from './tax'
import { plain, testDeal, trust } from './testData'
import type { Assumptions } from './types'
import { monthlyFigures, upfrontCosts, yearOneRatios } from './yearOne'

const off: RuleLimits = {
  maxUpfront: null,
  maxMonthlyShortfall: null,
  minIrrPct: null,
  availableCash: null,
  minReserve: null,
  mustSurviveBad: false,
}
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

describe('year 1', () => {
  it('adds up the upfront costs', () => {
    const u = upfrontCosts(testDeal, plain)
    expect(u.deposit).toBeCloseTo(100_000)
    // 26 275 + VAT + 1 546 + 2 200
    expect(u.transferCosts).toBeCloseTo(33_962.25)
    // On R900 000: 24 155 + VAT + 1 546 + 2 200 + 6 037.50
    expect(u.bondCosts).toBeCloseTo(37_561.75)
    expect(u.total).toBeCloseTo(171_524)
  })
  it('has no bond costs with a 100% deposit', () => {
    const cash = { ...plain, depositPct: 100 }
    expect(upfrontCosts(testDeal, cash).bondCosts).toBe(0)
    expect(monthlyFigures(testDeal, cash).bondRepayment).toBe(0)
    expect(project(testDeal, cash).years[0]!.equity).toBe(1_000_000)
  })
  it('charges no duty on a VAT sale and setup only for a trust', () => {
    const deal = { ...testDeal, price: 2_000_000 }
    expect(upfrontCosts(deal, plain).transferDuty).toBeCloseTo(33_786)
    expect(upfrontCosts({ ...deal, isNewBuild: true }, plain).transferDuty).toBe(0)
    expect(upfrontCosts(deal, { ...plain, trustSetupCost: 5_000 }).trustSetup).toBe(0)
    expect(upfrontCosts(deal, { ...trust, trustSetupCost: 5_000 }).trustSetup).toBe(5_000)
  })
  it('adds VAT to commission on the rent actually collected', () => {
    const month = monthlyFigures(testDeal, { ...plain, vacancyPct: 10, commissionPct: 10 })
    expect(month.rentCollected).toBeCloseTo(9_000)
    expect(month.commission).toBeCloseTo(1_035)
  })
  it('charges the placement fee with VAT on the full rent, every year', () => {
    const a = { ...plain, vacancyPct: 50, placementPct: 10, rentGrowthPct: 10, costGrowthPct: 50 }
    expect(monthlyFigures(testDeal, a).placement * 12).toBeCloseTo(13_800)
    const costsOf = (assumptions: Assumptions, emptyMonths: number) =>
      project(testDeal, assumptions, {
        rateChangePct: 0,
        emptyMonths,
        specialLevy: 0,
      }).years.map(({ costs }) => costs)
    const without = costsOf({ ...a, placementPct: 0 }, 3)
    const extra = costsOf(a, 3).map((costs, index) => costs - without[index]!)
    expect(extra[0]).toBeCloseTo(13_800)
    expect(extra[1]).toBeCloseTo(15_180)
  })
  it('takes maintenance from the full rent and the levy allowance from the levies', () => {
    const a = { ...plain, vacancyPct: 50, maintenancePct: 8, levyAllowancePct: 10 }
    const month = monthlyFigures(testDeal, a)
    expect(month.maintenance).toBeCloseTo(800)
    expect(month.levyAllowance).toBeCloseTo(150)
    expect(month.cashFlow).toBeCloseTo(5_000 - 800 - 150 - 2_200 - month.bondRepayment)
  })
  it('breaks even at the break-even rent', () => {
    const a = {
      ...plain,
      vacancyPct: 8,
      commissionPct: 8,
      insurance: 300,
      placementPct: 7.3,
      maintenancePct: 8,
      placementFee: 6_000,
    }
    const { breakEvenRent } = yearOneRatios(testDeal, a, monthlyFigures(testDeal, a))
    expect(monthlyFigures({ ...testDeal, rent: breakEvenRent! }, a).cashFlow).toBeCloseTo(0, 6)
  })
  it('has no break-even rent when the property is never let', () => {
    const a = { ...plain, vacancyPct: 100 }
    expect(yearOneRatios(testDeal, a, monthlyFigures(testDeal, a)).breakEvenRent).toBeNull()
  })
})

describe('IRR', () => {
  it('finds the yearly rate', () => {
    const flows = [-100, ...Array<number>(11).fill(0), 110]
    expect(irr(flows)).toBeCloseTo(0.1, 8)
    expect(presentValue(flows, 0.1)).toBeCloseTo(0, 8)
  })
  it('handles a loss', () => {
    expect(irr([-100, ...Array<number>(11).fill(0), 50])).toBeCloseTo(-0.5, 8)
  })
  it('is null without both money in and money out', () => {
    expect(irr([-100, -5])).toBeNull()
    expect(irr([5, 5])).toBeNull()
  })
})

describe('tax', () => {
  it('carries trust losses forward against later profit', () => {
    const first = taxTrustProfit(-30_000, 0, 0, 41)
    expect(first).toMatchObject({ trustTax: 0, recipientTax: 0, lossCarried: 30_000 })
    const second = taxTrustProfit(50_000, first.lossCarried, 0, 41)
    expect(second).toMatchObject({ taxable: 20_000, trustTax: 9_000, lossCarried: 0 })
  })
  it('taxes distributed profit at the recipient rate', () => {
    const t = taxTrustProfit(100_000, 0, 60, 31)
    expect(t.trustTax).toBeCloseTo(18_000)
    expect(t.recipientTax).toBeCloseTo(18_600)
  })
  it('only turns a personal loss into a saving when asked', () => {
    expect(taxPersonalProfit(-10_000, 0, 40, false)).toEqual({ tax: 0, lossCarried: 10_000 })
    expect(taxPersonalProfit(-10_000, 0, 40, true)).toEqual({ tax: -4_000, lossCarried: 0 })
  })
  it('applies the exemption and the higher donations rate', () => {
    expect(donationsTax(100_000, 150_000, 0).tax).toBe(0)
    expect(donationsTax(250_000, 150_000, 0).tax).toBe(20_000)
    expect(donationsTax(200_000, 0, 29_900_000).tax).toBeCloseTo(20_000 + 25_000)
  })
})

describe('projection', () => {
  it('pays the bond down to zero over its term', () => {
    const p = project(testDeal, plain)
    expect(p.years).toHaveLength(20)
    expect(p.years[19]!.bondBalance).toBeCloseTo(0, 2)
    expect(sum(p.years.map((y) => y.bondCapital))).toBeCloseTo(900_000, 1)
  })
  it('splits each repayment into interest and capital', () => {
    const y = project(testDeal, plain).years[0]!
    expect(y.bondInterest + y.bondCapital).toBeCloseTo(y.bondPaid)
    expect(y.bondBalance).toBeCloseTo(900_000 - y.bondCapital)
  })
  it('does not deduct capital repayments or special levies', () => {
    const y = project(testDeal, { ...plain, levyAllowancePct: 10 }).years[0]!
    expect(y.costs).toBeCloseTo(2_350 * 12)
    expect(y.taxableProfit).toBeCloseTo(120_000 - 2_200 * 12 - y.bondInterest)
  })
  it('counts the equity still held in the return, but not as cash', () => {
    const p = project(testDeal, { ...plain, valueGrowthPct: 5 })
    const { equity, value } = p.years.at(-1)!
    expect(equity).toBeCloseTo(value, 1)
    expect(sum(p.returnFlows) - sum(p.propertyFlows)).toBeCloseTo(equity)
    expect(p.propertyIrr).toBeCloseTo(irr(p.returnFlows)!)
  })
  it('grows rent, costs and value at the rates of each case', () => {
    const a = {
      ...plain,
      rentGrowthBadPct: 3,
      rentGrowthPct: 6,
      rentGrowthGoodPct: 10,
      costGrowthBadPct: 9,
      costGrowthPct: 7,
      costGrowthGoodPct: 5,
      valueGrowthBadPct: 2,
      valueGrowthPct: 5,
      valueGrowthGoodPct: 10,
    }
    const noStress = { rateChangePct: 0, emptyMonths: 0, specialLevy: 0 }
    const { scenarios } = analyse(testDeal, a, { best: noStress, bad: noStress }, off)
    const growth = ({ years }: Projection) =>
      [
        years[1]!.rent / years[0]!.rent,
        years[1]!.costs / years[0]!.costs,
        years[1]!.value / years[0]!.value,
      ].map((factor) => Math.round((factor - 1) * 100))
    expect(growth(scenarios.bad)).toEqual([3, 9, 2])
    expect(growth(scenarios.base)).toEqual([6, 7, 5])
    expect(growth(scenarios.best)).toEqual([10, 5, 10])
  })
  it('never makes the bad case better than the normal one, or the good case worse', () => {
    const low = { ...plain, rentGrowthPct: -5, costGrowthPct: 12, valueGrowthPct: -5 }
    expect(withGrowthOf(low, 'bad')).toEqual(low)
    const high = { ...plain, rentGrowthPct: 15, costGrowthPct: -5, valueGrowthPct: 15 }
    expect(withGrowthOf(high, 'best')).toEqual(high)
  })
  it('collects no rent in the empty months and pays the special levy once', () => {
    const p = project(testDeal, plain, {
      rateChangePct: 3,
      emptyMonths: 3,
      specialLevy: 20_000,
    })
    const base = project(testDeal, plain)
    expect(p.years[0]!.rent).toBe(90_000)
    expect(p.years[1]!.rent).toBe(120_000)
    expect(p.years[0]!.costs - base.years[0]!.costs).toBeCloseTo(20_000)
    expect(p.years[1]!.costs).toBeCloseTo(base.years[1]!.costs)
    expect(p.years[0]!.bondPaid).toBeGreaterThan(base.years[0]!.bondPaid)
  })
})

describe('trust and funder', () => {
  const cases: [string, Partial<Assumptions>][] = [
    ['losses', {}],
    ['profit kept in the trust', { depositPct: 80, valueGrowthPct: 6 }],
    ['profit distributed', { depositPct: 80, valueGrowthPct: 6, distributedPct: 100 }],
    ['interest on the loan', { loanRatePct: 8.25, valueGrowthPct: 5, rentGrowthPct: 6 }],
    ['rent counted for the trust', { rentCountsForTrust: true, trustAnnualCost: 8_000 }],
    ['a falling value', { valueGrowthPct: -10, termYears: 4 }],
    ['donations tax due', { depositPct: 100, donationsExemption: 0, valueGrowthPct: 5 }],
  ]
  it.each(cases)('accounts for every rand with %s', (_, change) => {
    const p = project(testDeal, { ...trust, ...change })
    expect(sum(p.funderFlows) + sum(p.trustFlows) + p.trustCash).toBeCloseTo(
      sum(p.propertyFlows),
      4,
    )
    expect(sum(p.ledger.map((entry) => entry.amount))).toBeCloseTo(p.loanUnpaid, 4)
    expect(p.trustCash).toBeGreaterThanOrEqual(-1e-6)
    expect(Math.max(...p.trustFlows)).toBeLessThanOrEqual(0)
  })

  it('splits the upfront costs and the monthly shortfall separately', () => {
    const p = project(testDeal, { ...trust, trustUpfrontPct: 30, trustMonthlyPct: 50 })
    expect(p.funderFlows[0]).toBeCloseTo(-p.upfront.total * 0.7)
    expect(p.trustFlows[0]).toBeCloseTo(-p.upfront.total * 0.3)
    expect(p.funderFlows[1]).toBeCloseTo(p.trustFlows[1]!)
  })
  it('lets rent count as the trust share when that is set', () => {
    // Rent covers more than 30% of all costs, so the individual funds the whole gap.
    const p = project(testDeal, { ...trust, rentCountsForTrust: true })
    expect(p.trustFlows[1]).toBeCloseTo(0)
    expect(p.funderFlows[1]).toBeCloseTo(p.propertyFlows[1]!)
  })
  it('does not count the loan as received until it is repaid', () => {
    const p = project(testDeal, { ...trust, termYears: 4 })
    expect(p.loanUnpaid).toBeGreaterThan(0)
    expect(Math.max(...p.funderFlows)).toBeLessThanOrEqual(0)
  })
  it('works out the yearly deemed donation on the loan', () => {
    // No bond and rent equal to costs, so the loan only changes at purchase.
    const p = project(
      { ...testDeal, rent: 2_200 },
      { ...trust, depositPct: 100, donationsExemption: 0 },
    )
    const loan = p.upfront.total * 0.7
    expect(p.years[0]!.deemedDonation).toBeCloseTo(loan * 0.0825, 2)
    expect(p.years[0]!.donationsTax).toBeCloseTo(loan * 0.0825 * 0.2, 2)
  })
  it('has no deemed donation at the official rate, and taxes the interest', () => {
    const p = project(
      { ...testDeal, rent: 2_200 },
      { ...trust, depositPct: 100, loanRatePct: 8.25 },
    )
    const y = p.years[0]!
    expect(y.deemedDonation).toBe(0)
    expect(y.tax).toBeCloseTo(-y.taxableProfit * 0.41, 2)
  })
})

describe('maximum offer', () => {
  it('returns a price that just meets the hurdle', () => {
    const a = { ...plain, valueGrowthPct: 5, hurdlePct: 12, rentGrowthPct: 5 }
    const offer = maxOffer(testDeal, a)!
    const at = (price: number) =>
      project({ ...testDeal, price, marketValue: testDeal.price }, a).propertyIrr!
    expect(at(offer)).toBeGreaterThanOrEqual(0.12)
    expect(at(offer + 2_000)).toBeLessThan(0.12)
  })
})

describe('rules', () => {
  const base = project(testDeal, plain)
  it('has no verdict when every rule is off', () => {
    expect(verdictOf(checkRules(off, base, base))).toBe('none')
  })
  it('reports the figure and the limit of a failed rule', () => {
    const [rule] = checkRules({ ...off, maxUpfront: 150_000 }, base, base)
    expect(rule).toMatchObject({ key: 'upfront', status: 'fail', limit: 150_000 })
    expect(rule!.actual! - rule!.limit!).toBeCloseTo(21_524)
  })
  it('fails the IRR rule when there is no IRR', () => {
    const loss = project({ ...testDeal, rent: 0 }, { ...plain, valueGrowthPct: -100 })
    expect(checkRules({ ...off, minIrrPct: 5 }, loss, loss)[0]!.status).toBe('fail')
  })
  it('asks for available cash instead of guessing', () => {
    const results = checkRules({ ...off, minReserve: 10_000, mustSurviveBad: true }, base, base)
    expect(results.map((r) => r.status)).toEqual(['incomplete', 'incomplete'])
    expect(verdictOf(results)).toBe('incomplete')
  })
  it('takes only the part above the monthly limit from the reserve', () => {
    // Untaxed, so every month has the same shortfall.
    const base = project(testDeal, { ...plain, marginalRatePct: 0 })
    const need = -base.holdingFlows[0]!
    expect(need).toBeGreaterThan(0)
    expect(lowestReserve(base, 300_000, need)).toBeCloseTo(300_000 - base.upfront.total)
    expect(lowestReserve(base, 300_000, need - 100)).toBeCloseTo(
      300_000 - base.upfront.total - 100 * 240,
    )
  })
})
