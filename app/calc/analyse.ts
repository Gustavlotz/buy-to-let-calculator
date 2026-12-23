import { maxOffer } from './maxOffer'
import { project, type Projection } from './projection'
import { checkRules, verdictOf, type RuleLimits, type RuleResult, type Verdict } from './rules'
import type { Assumptions, Deal, Scenario } from './types'
import { monthlyFigures, yearOneRatios, type MonthlyFigures, type YearOneRatios } from './yearOne'

export type ScenarioName = 'base' | 'best' | 'bad'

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
  const best = project(deal, assumptions, stress.best)
  const bad = project(deal, assumptions, stress.bad)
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
