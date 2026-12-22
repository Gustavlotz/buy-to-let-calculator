import type { Projection } from './projection'

/** A blank (null) limit means the rule is off. */
export interface RuleLimits {
  maxUpfront: number | null
  maxMonthlyShortfall: number | null
  minIrrPct: number | null
  /** All the cash available for this purchase. */
  availableCash: number | null
  /** Cash that must be left after the upfront costs. */
  minReserve: number | null
  mustSurviveBad: boolean
}

export interface RuleResult {
  key: 'upfront' | 'shortfall' | 'irr' | 'reserve' | 'bad'
  status: 'pass' | 'fail' | 'incomplete'
  /** Actual figure and limit in rand, or as a fraction for the IRR. */
  actual: number | null
  limit: number | null
}

export type Verdict = 'pass' | 'fail' | 'incomplete' | 'none'

/** Average cash needed each month in year 1, after tax and trust administration. */
export const yearOneShortfall = (p: Projection): number =>
  Math.max(0, -(p.years[0]?.cashAfterTax ?? 0) / 12)

/**
 * Lowest cash left in the bad case. You cover each month up to your monthly
 * limit from income; anything above it comes out of the cash left after buying.
 */
export function lowestReserve(bad: Projection, availableCash: number, monthly: number): number {
  let cash = availableCash - bad.upfront.total
  for (const flow of bad.holdingFlows) cash -= Math.max(0, -flow - monthly)
  return cash
}

export function checkRules(limits: RuleLimits, base: Projection, bad: Projection): RuleResult[] {
  const results: RuleResult[] = []
  const add = (key: RuleResult['key'], ok: boolean, actual: number | null, limit: number) =>
    results.push({ key, status: ok ? 'pass' : 'fail', actual, limit })
  const { maxUpfront, maxMonthlyShortfall, minIrrPct, availableCash, minReserve } = limits

  if (maxUpfront !== null) {
    add('upfront', base.upfront.total <= maxUpfront, base.upfront.total, maxUpfront)
  }
  if (maxMonthlyShortfall !== null) {
    const shortfall = yearOneShortfall(base)
    add('shortfall', shortfall <= maxMonthlyShortfall, shortfall, maxMonthlyShortfall)
  }
  if (minIrrPct !== null) {
    const limit = minIrrPct / 100
    add('irr', base.propertyIrr !== null && base.propertyIrr >= limit, base.propertyIrr, limit)
  }
  if (minReserve !== null) {
    if (availableCash === null) {
      results.push({ key: 'reserve', status: 'incomplete', actual: null, limit: minReserve })
    } else {
      const left = availableCash - base.upfront.total
      add('reserve', left >= minReserve, left, minReserve)
    }
  }
  if (limits.mustSurviveBad) {
    if (availableCash === null || maxMonthlyShortfall === null) {
      results.push({ key: 'bad', status: 'incomplete', actual: null, limit: null })
    } else {
      const lowest = lowestReserve(bad, availableCash, maxMonthlyShortfall)
      add('bad', lowest >= 0, lowest, 0)
    }
  }
  return results
}

export function verdictOf(results: RuleResult[]): Verdict {
  if (results.some((r) => r.status === 'fail')) return 'fail'
  if (results.some((r) => r.status === 'incomplete')) return 'incomplete'
  return results.length > 0 ? 'pass' : 'none'
}
