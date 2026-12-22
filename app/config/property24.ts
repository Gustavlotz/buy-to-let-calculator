import type { AttorneyBand, FlatBand, Source, Tariffs } from './tariffTypes.ts'

/** The parts of property24.com/Calculators/BondCalcMatrices that this app uses. */
export interface Property24Data {
  TransferDutiesBrackets: { Amount: number; BaseCost: number; ValuePercentage: number }[]
  TransferFeeBrackets: Property24Fee[]
  BondFeeBrackets: Property24Fee[]
  TransferLevyBrackets: { Amount: number; LevyCost: number }[]
  BondLevyBrackets: { Amount: number; LevyCost: number }[]
  TransferApplicationFeesTotal: number
  BondApplicationFeesTotal: number
}
interface Property24Fee {
  Amount: number
  BaseCost: number
  PartCost: number
  PartAmount: number | null
}
export interface Property24Snapshot {
  fetchedOn: string
  url: string
  data: Property24Data
}

/** Throws when the response no longer has the expected shape. */
export function toTariffs(data: Property24Data): Tariffs {
  const number = (value: unknown): number => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new Error(`Property24 sent an unexpected value: ${JSON.stringify(value)}`)
    }
    return value
  }
  const bands = <T extends { Amount: number }, R extends { over: number }>(
    rows: T[],
    convert: (row: T) => R,
  ): R[] => {
    if (!Array.isArray(rows) || rows.length === 0) throw new Error('Property24 sent an empty table')
    return rows.map((row) => convert(row)).sort((a, b) => b.over - a.over)
  }
  const fee = (row: Property24Fee): AttorneyBand => ({
    over: number(row.Amount),
    base: number(row.BaseCost),
    perStep: number(row.PartCost),
    step: row.PartAmount ? number(row.PartAmount) : 1,
  })
  const levy = (row: { Amount: number; LevyCost: number }): FlatBand => ({
    over: number(row.Amount),
    fee: number(row.LevyCost),
  })
  return {
    transferDuty: bands(data.TransferDutiesBrackets, (row) => ({
      over: number(row.Amount),
      base: number(row.BaseCost),
      rate: number(row.ValuePercentage) / 100,
    })),
    transferFee: bands(data.TransferFeeBrackets, fee),
    bondFee: bands(data.BondFeeBrackets, fee),
    deedsTransfer: bands(data.TransferLevyBrackets, levy),
    deedsBond: bands(data.BondLevyBrackets, levy),
    transferSundries: number(data.TransferApplicationFeesTotal),
    bondSundries: number(data.BondApplicationFeesTotal),
  }
}

export const property24Source = (snapshot: Property24Snapshot): Source => ({
  what: 'Property24 fee tables',
  value: 'Duty, attorney and Deeds Office fees',
  source: 'Property24',
  url: snapshot.url,
  checkedOn: snapshot.fetchedOn,
  note: 'Run "npm run update-rates" to refresh.',
})
