import type { Analysis } from '../calc/analyse'
import type { RuleResult, Verdict } from '../calc/rules'
import { formatPercent, formatRand, formatReturn } from '../format'

export interface Metric {
  label: string
  hint?: string
  /** What this property's figure is based on, where that differs between properties. */
  basis?: (analysis: Analysis) => string
  text: (analysis: Analysis) => string
  /** Used for sorting. */
  value: (analysis: Analysis) => number | null
}

const rand = (
  label: string,
  value: (analysis: Analysis) => number | null,
  hint?: string,
): Metric => ({
  label,
  hint,
  value,
  text: (analysis) => {
    const amount = value(analysis)
    return amount === null ? 'None' : formatRand(amount)
  },
})
const percent = (
  label: string,
  value: (analysis: Analysis) => number | null,
  hint?: string,
): Metric => ({ label, hint, value, text: (analysis) => formatReturn(value(analysis)) })

export const METRICS = {
  propertyIrr: percent(
    'Property return (IRR)',
    (a) => a.scenarios.base.propertyIrr,
    'Yearly, after all tax and the sale',
  ),
  funderIrr: percent(
    'Funder return (IRR)',
    (a) => a.scenarios.base.funderIrr,
    "Only the individual's own cash",
  ),
  cashBeforeTax: rand(
    'Cash flow per month',
    (a) => a.scenarios.base.years[0]!.cashBeforeTax / 12,
    'Year 1, before tax and trust admin',
  ),
  cashAfterTax: rand(
    'Cash flow after tax',
    (a) => a.scenarios.base.years[0]!.cashAfterTax / 12,
    'Per month in year 1, after trust admin',
  ),
  upfront: rand('Upfront cash', (a) => a.scenarios.base.upfront.total),
  maxOffer: {
    ...rand('Maximum offer', (a) => a.maxOffer, 'Highest price that earns your comparison return'),
    basis: (a) => (a.offerUsesSales ? 'Based on comparable sales' : 'Based on the asking price'),
  },
  grossYield: percent('Gross yield', (a) => a.ratios.grossYield),
  netYield: percent('Net yield', (a) => a.ratios.netYield, 'After running costs, before the bond'),
  breakEvenRent: rand(
    'Break-even rent',
    (a) => a.ratios.breakEvenRent,
    'Monthly rent that covers costs and the bond',
  ),
  totalInvested: rand(
    'Total cash invested',
    (a) => a.scenarios.base.totalInvested,
    'Upfront plus every month that runs short',
  ),
  profit: rand(
    'Profit after the sale',
    (a) => a.scenarios.base.profit,
    'All cash in less all cash out',
  ),
} satisfies Record<string, Metric>

export const VERDICTS: Record<Verdict, { icon: string; label: string }> = {
  pass: { icon: '✓', label: 'Passes your rules' },
  fail: { icon: '✕', label: 'Fails a rule' },
  incomplete: { icon: '?', label: 'Incomplete' },
  none: { icon: '–', label: 'No rules set' },
}

const ifFailed = ({ status }: RuleResult, text: string): string =>
  status === 'fail' ? `: ${text}` : ''
const gapOf = ({ actual, limit }: RuleResult): number => Math.abs((actual ?? 0) - (limit ?? 0))

/** "R110 000, limit R100 000: R10 000 too much". */
function againstLimit(rule: RuleResult, limitName: string, miss: string): string {
  const missed = ifFailed(rule, `${formatRand(gapOf(rule))} ${miss}`)
  return `${formatRand(rule.actual!)}, ${limitName} ${formatRand(rule.limit!)}${missed}`
}

const RULES: Record<RuleResult['key'], { label: string; detail: (rule: RuleResult) => string }> = {
  upfront: {
    label: 'Upfront cash',
    detail: (rule) => againstLimit(rule, 'limit', 'too much'),
  },
  shortfall: {
    label: 'Monthly shortfall, year 1',
    detail: (rule) => againstLimit(rule, 'limit', 'too much'),
  },
  irr: {
    label: 'Property return',
    detail: (rule) => {
      const minimum = `minimum ${formatPercent(rule.limit!)}`
      if (rule.actual === null) return `No return, ${minimum}`
      const points = (gapOf(rule) * 100).toFixed(1).replace('.', ',')
      const missed = ifFailed(rule, `${points} points short`)
      return `${formatPercent(rule.actual)}, ${minimum}${missed}`
    },
  },
  reserve: {
    label: 'Cash reserve after buying',
    detail: (rule) =>
      rule.status === 'incomplete'
        ? 'Fill in your available cash under Rules'
        : againstLimit(rule, 'minimum', 'short'),
  },
  bad: {
    label: 'Survives the bad case',
    detail: (rule) => {
      if (rule.status === 'incomplete') {
        return 'Fill in available cash and the monthly limit under Rules'
      }
      if (rule.status === 'fail') return `Cash runs out: ${formatRand(gapOf(rule))} short`
      return `${formatRand(rule.actual!)} left after covering the bad case`
    },
  },
}

/** Says what the rule found and, when it fails, by how much. */
export function describeRule(rule: RuleResult): { label: string; detail: string } {
  const { label, detail } = RULES[rule.key]
  return { label, detail: detail(rule) }
}
