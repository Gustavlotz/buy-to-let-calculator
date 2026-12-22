import {
  OPINIONS,
  type MunicipalFigures,
  type MunicipalList,
  type Opinion,
} from '../app/location/municipal/municipalTypes.ts'

export const LIST_VERSION = 2
export const AUDIT_YEARS = 5
/** There are 257, so fewer finished audits mean that the year's results are still coming in. */
const MIN_AUDITS = 200
/** Below this a municipality buys power for itself or for a few customers, not for a town. */
const MIN_ELECTRICITY = 20_000_000

/** The codes that National Treasury uses for the lines in the income statement. */
export const ITEMS = {
  electricityBilled: '0300',
  electricityBought: '3300',
  totalSpending: '4400',
} as const

export interface Audit {
  'demarcation.code': string
  'demarcation.label': string
  'financial_year_end.year': number
  'opinion.code': string
}
export interface Amount {
  'demarcation.code': string
  'item.code': string
  'function.label'?: string
  'amount.sum': number | null
}

/** The API leaves out rows beyond its page size without an error. */
export function checkComplete<T>(rows: T[], total: number): T[] {
  if (rows.length < total) {
    throw new Error(`The source sent only ${rows.length} of ${total} rows`)
  }
  return rows
}

/** The newest day in the datasets' update times, such as "2026-12-08T09:51". */
export function findUpdateDay(times: (string | undefined)[]): string {
  const newest = Math.max(...times.map((time) => Date.parse(time?.slice(0, 10) ?? '')))
  if (!Number.isFinite(newest)) throw new Error('The source does not say when it was updated')
  return new Date(newest).toISOString().slice(0, 10)
}

const isOpinion = (code: string): code is Opinion => Object.hasOwn(OPINIONS, code)

/** The newest year with most of its audits finished. */
export function findYear(audits: Audit[]): number {
  const finished = new Map<number, number>()
  for (const { 'financial_year_end.year': year, 'opinion.code': opinion } of audits) {
    if (opinion !== 'outstanding') finished.set(year, (finished.get(year) ?? 0) + 1)
  }
  const years = [...finished].filter(([, count]) => count >= MIN_AUDITS).map(([year]) => year)
  if (years.length === 0) throw new Error('The source has no year with enough audits')
  return Math.max(...years)
}

function addUp(amounts: Amount[]): Map<string, number> {
  const totals = new Map<string, number>()
  for (const { 'demarcation.code': code, 'amount.sum': amount } of amounts) {
    if (amount !== null) totals.set(code, (totals.get(code) ?? 0) + amount)
  }
  return totals
}

const toPct = (part: number, whole: number) => Math.round((part / whole) * 100)

function findMiddle(values: (number | undefined)[]): number {
  const sorted = values.filter((value) => value !== undefined).sort((a, b) => a - b)
  const middle = sorted[Math.floor(sorted.length / 2)]
  if (middle === undefined) throw new Error('The source has no amounts')
  return middle
}

export function readMunicipalities(
  year: number,
  audits: Audit[],
  statement: Amount[],
  badSpending: Amount[],
): Pick<MunicipalList, 'year' | 'typical' | 'municipalities'> {
  const ofItem = (item: string) => statement.filter((amount) => amount['item.code'] === item)
  const billed = addUp(ofItem(ITEMS.electricityBilled))
  // Johannesburg also has R8.6 billion of purchases under "Property Services", which is a mistake.
  const bought = addUp(
    ofItem(ITEMS.electricityBought).filter((amount) => amount['function.label'] === 'Electricity'),
  )
  const spent = addUp(ofItem(ITEMS.totalSpending))
  const bad = addUp(badSpending)

  const municipalities: Record<string, MunicipalFigures> = {}
  const newestFirst = audits
    .filter((audit) => audit['financial_year_end.year'] <= year)
    .sort((a, b) => b['financial_year_end.year'] - a['financial_year_end.year'])
  for (const audit of newestFirst) {
    const opinion = audit['opinion.code']
    if (!isOpinion(opinion)) throw new Error(`The source has an unknown opinion, "${opinion}"`)
    const figures = (municipalities[audit['demarcation.code']] ??= {
      name: audit['demarcation.label'],
      audits: [],
    })
    figures.audits.push({ year: audit['financial_year_end.year'], opinion })
  }

  for (const [code, figures] of Object.entries(municipalities)) {
    const [sales = 0, cost = 0, total = 0] = [billed.get(code), bought.get(code), spent.get(code)]
    // Bills of nothing mean that the municipality did not report them.
    if (sales > 0 && cost >= MIN_ELECTRICITY) figures.electricityPct = toPct(sales, cost)
    const amount = bad.get(code)
    if (amount === undefined) continue
    figures.badSpending = amount
    if (total > 0) figures.badSpendingPct = toPct(amount, total)
  }
  const all = Object.values(municipalities)
  return {
    year,
    typical: {
      electricityPct: findMiddle(all.map(({ electricityPct }) => electricityPct)),
      badSpendingPct: findMiddle(all.map(({ badSpendingPct }) => badSpendingPct)),
    },
    municipalities,
  }
}
