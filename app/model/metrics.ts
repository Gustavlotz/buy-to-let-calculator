import type { Analysis } from '../calc/analyse'
import type { RuleResult, Verdict } from '../calc/rules'
import { formatPercent, formatRand, formatReturn } from '../format'

export interface Metric {
  label: string
  hint?: string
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
  maxOffer: rand(
    'Maximum offer',
    (a) => a.maxOffer,
    'Highest price that earns your comparison return',
  ),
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
  profit: rand('Profit after the sale', (a) => a.scenarios.base.profit, 'All cash in less all cash out'),
} satisfies Record<string, Metric>

export const VERDICTS: Record<Verdict, { icon: string; label: string }> = {
  pass: { icon: '✓', label: 'Passes your rules' },
  fail: { icon: '✕', label: 'Fails a rule' },
  incomplete: { icon: '?', label: 'Rules need limits' },
  none: { icon: '–', label: 'No rules set' },
}

/** Says what the rule found and, when it fails, by how much. */
export function describeRule({ key, status, actual, limit }: RuleResult): {
  label: string
  detail: string
} {
  const gap = Math.abs((actual ?? 0) - (limit ?? 0))
  const failed = status === 'fail'
  switch (key) {
    case 'upfront':
      return {
        label: 'Upfront cash',
        detail: `${formatRand(actual!)}, limit ${formatRand(limit!)}${failed ? `: ${formatRand(gap)} too much` : ''}`,
      }
    case 'shortfall':
      return {
        label: 'Monthly shortfall, year 1',
        detail: `${formatRand(actual!)}, limit ${formatRand(limit!)}${failed ? `: ${formatRand(gap)} too much` : ''}`,
      }
    case 'irr':
      return {
        label: 'Property return',
        detail:
          actual === null
            ? `No return, minimum ${formatPercent(limit!)}`
            : `${formatPercent(actual)}, minimum ${formatPercent(limit!)}${failed ? `: ${(gap * 100).toFixed(1).replace('.', ',')} points short` : ''}`,
      }
    case 'reserve':
      return {
        label: 'Cash reserve after buying',
        detail:
          status === 'incomplete'
            ? 'Fill in your available cash under Rules'
            : `${formatRand(actual!)}, minimum ${formatRand(limit!)}${failed ? `: ${formatRand(gap)} short` : ''}`,
      }
    case 'bad':
      return {
        label: 'Survives the bad case',
        detail:
          status === 'incomplete'
            ? 'Fill in available cash and the monthly limit under Rules'
            : failed
              ? `Cash runs out: ${formatRand(gap)} short`
              : `${formatRand(actual!)} left after covering the bad case`,
      }
  }
}
