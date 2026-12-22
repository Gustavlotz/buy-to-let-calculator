/**
 * Saves Property24's current fee tables and compares them with the official ones.
 * A script, because browsers block the app from calling Property24 directly.
 */
import { writeFile } from 'node:fs/promises'
import { attorneyFee, flatFee, transferDuty } from '../app/calc/fees.ts'
import { officialTariffs } from '../app/config/officialTariffs.ts'
import { toTariffs, type Property24Data } from '../app/config/property24.ts'

const url = 'https://www.property24.com/Calculators/BondCalcMatrices'
const response = await fetch(url, { signal: AbortSignal.timeout(20_000) })
if (!response.ok) throw new Error(`Property24 answered ${response.status}`)
const data = (await response.json()) as Property24Data
const latest = toTariffs(data)

const snapshot = { fetchedOn: new Date().toISOString().slice(0, 10), url, data }
await writeFile(
  new URL('../app/config/property24.json', import.meta.url),
  JSON.stringify(snapshot, null, 2) + '\n',
)
console.log(`Saved Property24 tables for ${snapshot.fetchedOn}.\n`)

const rows = [500_000, 1_000_000, 2_000_000, 5_000_000].flatMap((value) =>
  [
    ['Transfer duty', transferDuty(officialTariffs, value), transferDuty(latest, value)] as const,
    [
      'Attorney fee',
      attorneyFee(officialTariffs.transferFee, value),
      attorneyFee(latest.transferFee, value),
    ] as const,
    [
      'Deeds Office',
      flatFee(officialTariffs.deedsTransfer, value),
      flatFee(latest.deedsTransfer, value),
    ] as const,
  ].map(([fee, official, property24]) => ({
    price: value,
    fee,
    official,
    property24,
    difference: Math.round(property24 - official),
  })),
)
console.table(rows)
