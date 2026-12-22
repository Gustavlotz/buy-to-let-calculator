import type { AttorneyBand, FlatBand, Tariffs } from '../config/tariffTypes.ts'

const bandFor = <T extends { over: number }>(bands: T[], value: number): T | undefined =>
  bands.find((band) => value > band.over)

export function transferDuty(tariffs: Tariffs, price: number): number {
  const band = bandFor(tariffs.transferDuty, price)
  return band ? band.base + (price - band.over) * band.rate : 0
}

/** Attorney fee before VAT, on the price (transfer) or the loan (bond). */
export function attorneyFee(bands: AttorneyBand[], value: number): number {
  const band = bandFor(bands, value)
  return band ? band.base + Math.ceil((value - band.over) / band.step) * band.perStep : 0
}

export const flatFee = (bands: FlatBand[], value: number): number => bandFor(bands, value)?.fee ?? 0
