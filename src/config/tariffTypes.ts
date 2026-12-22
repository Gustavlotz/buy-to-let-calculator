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
  note?: string
}
