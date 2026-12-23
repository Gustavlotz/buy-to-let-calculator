import type { RuleLimits } from '../calc/rules'
import type { Property } from './document'

/** The figures a property needs before it can pass. A 0 counts as filled in. */
export function missingFigures(property: Property): string[] {
  const { price, rent, levies, rates, noBodyCorporate } = property
  const missing: string[] = []
  if (price === null) missing.push('asking price')
  if (rent === null) missing.push('rent')
  if (levies === null && !noBodyCorporate) missing.push('levies')
  if (rates === null) missing.push('rates and taxes')
  return missing
}

/** The values that the rules in use need, matching `checkRules`. */
export function missingLimits(limits: RuleLimits): string[] {
  const { maxUpfront, maxMonthlyShortfall, minIrrPct, availableCash, minReserve } = limits
  const { mustSurviveBad } = limits
  const isAnySet =
    mustSurviveBad ||
    [maxUpfront, maxMonthlyShortfall, minIrrPct, minReserve].some((limit) => limit !== null)
  if (!isAnySet) return ['at least one rule']

  const missing: string[] = []
  if (availableCash === null && (mustSurviveBad || minReserve !== null)) {
    missing.push('cash available (rules)')
  }
  if (maxMonthlyShortfall === null && mustSurviveBad) {
    missing.push('maximum monthly shortfall (rules)')
  }
  return missing
}
