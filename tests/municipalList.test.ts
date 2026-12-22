import { describe, expect, it } from 'vitest'
import {
  checkComplete,
  findUpdateDay,
  findYear,
  readMunicipalities,
  type Amount,
  type Audit,
} from '../scripts/municipalList.ts'

const audit = (year: number, opinion = 'qualified', code = 'JHB'): Audit => ({
  'demarcation.code': code,
  'demarcation.label': `Name of ${code}`,
  'financial_year_end.year': year,
  'opinion.code': opinion,
})
const audits = (count: number, year: number, opinion?: string) =>
  Array.from({ length: count }, (_, i) => audit(year, opinion, `M${i}`))
const amount = (item: string, sum: number | null, code = 'JHB', label = 'Electricity'): Amount => ({
  'demarcation.code': code,
  'item.code': item,
  'function.label': label,
  'amount.sum': sum,
})
const statement = (sales: number, cost: number, total = 1_000_000_000) => [
  amount('0300', sales),
  amount('3300', cost),
  amount('4400', total),
]
const other = [
  amount('0300', 30_000_000, 'CPT'),
  amount('3300', 20_000_000, 'CPT'),
  amount('4400', 100_000_000, 'CPT'),
]
const read = (rows: Amount[], bad: Amount[] = []) =>
  readMunicipalities(
    2025,
    [audit(2025), audit(2025, 'unqualified', 'CPT')],
    [...other, ...rows],
    [amount('irregular', 10_000_000, 'CPT'), ...bad],
  )

describe('checkComplete', () => {
  it('rejects an answer with rows missing', () => {
    expect(checkComplete([1, 2], 2)).toEqual([1, 2])
    expect(() => checkComplete([1, 2], 3)).toThrow('only 2 of 3 rows')
  })
})

describe('findUpdateDay', () => {
  it('takes the newest day', () => {
    const times = ['2026-12-08T09:51', '2026-12-09T10:22', '2026-11-30T08:00']
    expect(findUpdateDay(times)).toBe('2026-12-09')
  })
  it.each([undefined, 'soon'])('rejects a dataset updated "%s"', (time) => {
    expect(() => findUpdateDay(['2026-12-08T09:51', time])).toThrow('when it was updated')
  })
})

describe('findYear', () => {
  it('takes the newest year with 200 finished audits', () => {
    const newest = [...audits(199, 2026), ...audits(50, 2026, 'outstanding')]
    expect(findYear([...audits(200, 2024), ...audits(200, 2025), ...newest])).toBe(2025)
  })
  it('rejects a source without enough audits', () => {
    expect(() => findYear(audits(199, 2025))).toThrow('no year with enough audits')
  })
})

describe('readMunicipalities', () => {
  it('lists the audits from new to old, up to the year', () => {
    const rows = [audit(2024, 'adverse'), audit(2026), audit(2025)]
    const { municipalities } = readMunicipalities(2025, rows, statement(30e6, 20e6), [
      amount('irregular', 1),
    ])
    expect(municipalities.JHB).toMatchObject({
      name: 'Name of JHB',
      audits: [
        { year: 2025, opinion: 'qualified' },
        { year: 2024, opinion: 'adverse' },
      ],
    })
  })
  it('counts electricity bought only where it is booked as electricity', () => {
    const misplaced = amount('3300', 50_000_000, 'JHB', 'Property Services')
    const { municipalities } = read([...statement(111_000_000, 100_000_000), misplaced])
    expect(municipalities.JHB?.electricityPct).toBe(111)
  })
  it.each([
    ['it buys little', 30_000_000, 19_999_999],
    ['nothing was billed', 0, 50_000_000],
  ])('has no electricity figure when %s', (_, sales, cost) => {
    expect(read(statement(sales, cost)).municipalities.JHB).not.toHaveProperty('electricityPct')
  })
  it('adds up the bad spending and compares it with all spending', () => {
    const bad = [
      amount('irregular', 200_000_000),
      amount('fruitless', 140_000_000),
      amount('unauthorised', null),
    ]
    expect(read(statement(0, 0), bad).municipalities.JHB).toMatchObject({
      badSpending: 340_000_000,
      badSpendingPct: 34,
    })
  })
  it('gives no percentage without the total, and no amount without a report', () => {
    const { JHB } = read([], [amount('irregular', 5)]).municipalities
    expect(JHB).toMatchObject({ badSpending: 5 })
    expect(JHB).not.toHaveProperty('badSpendingPct')
    expect(read([]).municipalities.JHB).not.toHaveProperty('badSpending')
  })
  it('takes the middle figure as typical', () => {
    const codes = ['A', 'B', 'C']
    const sales = [200e6, 50e6, 110e6]
    const bad = [90e6, 1e6, 20e6]
    const { typical } = readMunicipalities(
      2025,
      codes.map((code) => audit(2025, 'qualified', code)),
      codes.flatMap((code, i) => [
        amount('0300', sales[i] ?? null, code),
        amount('3300', 100e6, code),
        amount('4400', 100e6, code),
      ]),
      codes.map((code, i) => amount('irregular', bad[i] ?? null, code)),
    )
    expect(typical).toEqual({ electricityPct: 110, badSpendingPct: 20 })
  })
  it('rejects unknown opinions and missing amounts', () => {
    expect(() => readMunicipalities(2025, [audit(2025, 'great')], [], [])).toThrow('"great"')
    expect(() => readMunicipalities(2025, [audit(2025)], [], [])).toThrow('no amounts')
  })
})
