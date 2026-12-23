import { maxOffer } from './maxOffer'
import { project, type Projection } from './projection'
import { checkRules, verdictOf, type RuleLimits, type RuleResult, type Verdict } from './rules'
import type { Assumptions, Deal, Scenario } from './types'
import { monthlyFigures, yearOneRatios, type MonthlyFigures, type YearOneRatios } from './yearOne'

export type ScenarioName = 'base' | 'best' | 'bad'

/**
 * The assumptions with the growth of one case. The base case is the normal one. The bad case is
 * never better than it, and the good case never worse, even when only the normal figure changed.
 */
export function withGrowthOf(a: Assumptions, name: ScenarioName): Assumptions {
  if (name === 'base') return a
  if (name === 'bad') {
    return {
      ...a,
      rentGrowthPct: Math.min(a.rentGrowthBadPct, a.rentGrowthPct),
      costGrowthPct: Math.max(a.costGrowthBadPct, a.costGrowthPct),
      valueGrowthPct: Math.min(a.valueGrowthBadPct, a.valueGrowthPct),
    }
  }
  return {
    ...a,
    rentGrowthPct: Math.max(a.rentGrowthGoodPct, a.rentGrowthPct),
    costGrowthPct: Math.min(a.costGrowthGoodPct, a.costGrowthPct),
    valueGrowthPct: Math.max(a.valueGrowthGoodPct, a.valueGrowthPct),
  }
}

export interface Analysis {
  assumptions: Assumptions
  month: MonthlyFigures
  /** Monthly cash flow if the bond rate were one point higher. */
  cashFlowRateUp: number
  ratios: YearOneRatios
  scenarios: Record<ScenarioName, Projection>
  maxOffer: number | null
  /** True when the maximum offer uses a market value other than the asking price. */
  offerUsesSales: boolean
  rules: RuleResult[]
  verdict: Verdict
}

export function analyse(
  deal: Deal,
  assumptions: Assumptions,
  stress: Record<'best' | 'bad', Scenario>,
  limits: RuleLimits,
  /** What the property is worth, for the maximum offer only. */
  marketValue?: number,
): Analysis {
  const month = monthlyFigures(deal, assumptions)
  const base = project(deal, assumptions)
  const best = project(deal, withGrowthOf(assumptions, 'best'), stress.best)
  const bad = project(deal, withGrowthOf(assumptions, 'bad'), stress.bad)
  const rules = checkRules(limits, base, bad)
  return {
    assumptions,
    month,
    cashFlowRateUp: monthlyFigures(deal, {
      ...assumptions,
      bondRatePct: assumptions.bondRatePct + 1,
    }).cashFlow,
    ratios: yearOneRatios(deal, assumptions, month),
    scenarios: { base, best, bad },
    maxOffer: maxOffer({ ...deal, marketValue: marketValue ?? deal.marketValue }, assumptions),
    offerUsesSales: marketValue !== undefined,
    rules,
    verdict: verdictOf(rules),
  }
}
