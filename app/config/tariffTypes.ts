/** Every band applies to values strictly above `over`. Lists run from highest to lowest. */
export interface DutyBand {
  over: number
  base: number
  /** Fraction of the value above `over`. */
  rate: number
}
export interface AttorneyBand {
  over: number
  base: number
  perStep: number
  step: number
}
export interface FlatBand {
  over: number
  fee: number
}

export interface Tariffs {
  transferDuty: DutyBand[]
  /** Attorney fees before VAT. */
  transferFee: AttorneyBand[]
  bondFee: AttorneyBand[]
  /** Deeds Office fees; no VAT applies. */
  deedsTransfer: FlatBand[]
  deedsBond: FlatBand[]
  /** Attorney extras such as FICA, searches and postage. */
  transferSundries: number
  bondSundries: number
}

export interface Source {
  what: string
  value: string
  source: string
  url: string
  checkedOn: string
  /** The first day on which the value may have changed. Left out for an estimate. */
  recheckOn?: string
  note?: string
}

/** The rates that may have changed by `today`, a day such as "2026-12-23". */
export const ratesToRecheck = (sources: Source[], today: string): Source[] =>
  sources.filter(({ recheckOn }) => recheckOn !== undefined && recheckOn <= today)
