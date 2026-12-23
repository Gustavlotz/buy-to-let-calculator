import type { Verdict } from '../calc/rules'
import type { NumberLimits } from './fields'

export const CHECK_STATUSES = {
  unchecked: 'Not checked',
  ok: 'OK',
  concern: 'Concern',
  dealBreaker: 'Deal-breaker',
  notApplicable: 'Not applicable',
} as const
export type CheckStatus = keyof typeof CHECK_STATUSES

export const CHECK_GROUPS = [
  {
    title: 'Body corporate / HOA',
    essential: true,
    checks: [
      { key: 'levyStatement', label: 'Levy statement' },
      { key: 'financialStatements', label: 'Financial statements' },
      { key: 'agmMinutes', label: 'AGM minutes' },
      { key: 'maintenancePlan', label: 'Maintenance plan and reserve fund' },
      { key: 'specialLevies', label: 'Special levies' },
      { key: 'levyArrears', label: 'Levy arrears' },
      { key: 'rentalRules', label: 'Rental rules' },
      { key: 'buildingInsurance', label: 'Building insurance' },
    ],
  },
  {
    title: 'Condition',
    essential: true,
    checks: [
      { key: 'disclosureForm', label: "Seller's disclosure form" },
      { key: 'inspection', label: 'Inspection' },
    ],
  },
  {
    title: 'Legal',
    essential: true,
    checks: [
      { key: 'titleDeed', label: 'Title deed restrictions' },
      { key: 'approvedPlans', label: 'Approved plans' },
      { key: 'complianceCertificates', label: 'Compliance certificates' },
    ],
  },
  {
    title: 'Price',
    essential: true,
    checks: [{ key: 'comparableSales', label: 'Comparable sales' }],
  },
  {
    title: 'Location',
    essential: true,
    checks: [{ key: 'safety', label: 'Safety' }],
  },
  {
    title: 'Other checks',
    essential: false,
    checks: [
      { key: 'managementQuote', label: 'Management quote' },
      { key: 'competingSupply', label: 'Competing supply' },
      { key: 'resaleEvidence', label: 'Resale evidence' },
      { key: 'security', label: 'Security' },
      { key: 'internet', label: 'Internet' },
      { key: 'backup', label: 'Backup power and water' },
      { key: 'parking', label: 'Parking' },
    ],
  },
] as const
export type CheckKey = (typeof CHECK_GROUPS)[number]['checks'][number]['key']

export const CHECK_COST_LIMITS: NumberLimits = { unit: 'R', min: 0, max: 10_000_000 }

export interface Check {
  status: CheckStatus
  note: string
  source: string
  /** A day such as "2026-12-23", or ''. */
  checkedOn: string
  cost: number | null
}
export type Checklist = Record<CheckKey, Check>

const keysWhere = (isWanted: (essential: boolean) => boolean): CheckKey[] =>
  CHECK_GROUPS.filter(({ essential }) => isWanted(essential)).flatMap(({ checks }) =>
    checks.map(({ key }) => key),
  )
export const CHECK_KEYS = keysWhere(() => true)
export const ESSENTIAL_KEYS = keysWhere((essential) => essential)
const BODY_CORPORATE_KEYS = new Set<CheckKey>(CHECK_GROUPS[0].checks.map(({ key }) => key))
export const NO_BODY_CORPORATE = 'No body corporate or HOA'

export const emptyChecklist = (): Checklist =>
  Object.fromEntries(
    CHECK_KEYS.map((key) => [
      key,
      { status: 'unchecked', note: '', source: '', checkedOn: '', cost: null },
    ]),
  ) as Checklist

interface CheckedProperty {
  checklist: Checklist
  noBodyCorporate: boolean
}
export const isRuledOut = ({ noBodyCorporate }: CheckedProperty, key: CheckKey): boolean =>
  noBodyCorporate && BODY_CORPORATE_KEYS.has(key)

/** The checks as they count. The saved ones stay as they are, so the option can be turned off. */
export function checklistInUse(property: CheckedProperty): Checklist {
  const checklist = { ...property.checklist }
  for (const key of CHECK_KEYS) {
    if (!isRuledOut(property, key)) continue
    checklist[key] = {
      status: 'notApplicable',
      note: NO_BODY_CORPORATE,
      source: '',
      checkedOn: '',
      cost: null,
    }
  }
  return checklist
}

/** "Not applicable" only counts with a note that says why. */
export const needsNote = ({ status, note }: Check): boolean =>
  status === 'notApplicable' && note.trim() === ''

export interface CheckCounts {
  unchecked: number
  concerns: number
  dealBreakers: number
}

export function countChecks(checklist: Checklist, keys: readonly CheckKey[]): CheckCounts {
  const checks = keys.map((key) => checklist[key])
  const count = (status: CheckStatus) => checks.filter((check) => check.status === status).length
  return {
    unchecked: count('unchecked') + checks.filter((check) => needsNote(check)).length,
    concerns: count('concern'),
    dealBreakers: count('dealBreaker'),
  }
}

export interface Review extends CheckCounts {
  verdict: Exclude<Verdict, 'none'>
  essentialUnchecked: number
  /** What still has to be filled in or checked before it can pass. */
  missing: string[]
}

/** `rules` is the calculator's verdict, or undefined without a price and rent. */
export function reviewChecklist(
  checklist: Checklist,
  missingFigures: readonly string[],
  rules?: Verdict,
): Review {
  const counts = countChecks(checklist, CHECK_KEYS)
  const essentialUnchecked = countChecks(checklist, ESSENTIAL_KEYS).unchecked
  const missing = [...missingFigures]
  if (essentialUnchecked > 0) {
    missing.push(`${essentialUnchecked} essential ${essentialUnchecked === 1 ? 'check' : 'checks'}`)
  }
  let verdict: Review['verdict'] = 'pass'
  if (counts.dealBreakers > 0 || rules === 'fail') verdict = 'fail'
  else if (missing.length > 0) verdict = 'incomplete'
  return { ...counts, essentialUnchecked, missing, verdict }
}

const describeConcerns = (count: number): string =>
  `${count === 0 ? 'no' : count} ${count === 1 ? 'concern' : 'concerns'}`

export function describeReview({ verdict, concerns }: Review): string {
  if (verdict === 'fail') return 'Fails'
  return verdict === 'incomplete' ? 'Incomplete' : `Passes, ${describeConcerns(concerns)}`
}

/** "Missing: rent, 2 essential checks", or '' unless that is what holds the verdict back. */
export const describeMissing = ({ verdict, missing }: Review): string =>
  verdict === 'incomplete' ? `Missing: ${missing.join(', ')}` : ''

/** "12 (9 essential)". */
export const describeUnchecked = ({ unchecked, essentialUnchecked }: Review): string =>
  essentialUnchecked > 0 ? `${unchecked} (${essentialUnchecked} essential)` : String(unchecked)

/** "8 not checked, no concerns, 1 deal-breaker". */
export function describeCounts({ unchecked, concerns, dealBreakers }: CheckCounts): string {
  const parts = [`${unchecked} not checked`, describeConcerns(concerns)]
  if (dealBreakers > 0) {
    parts.push(`${dealBreakers} ${dealBreakers === 1 ? 'deal-breaker' : 'deal-breakers'}`)
  }
  return parts.join(', ')
}
