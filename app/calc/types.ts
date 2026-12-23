/** What is being bought. Money is rand; levies, rates and rent are per month. */
export interface Deal {
  price: number
  /** What the property is worth today, when that differs from the price paid. */
  marketValue?: number
  rent: number
  levies: number
  rates: number
  isNewBuild: boolean
}

/** Percentages are whole numbers: 30 means 30%. */
export interface Assumptions {
  depositPct: number
  bondRatePct: number
  termYears: number

  /** Share of the year without rent. */
  vacancyPct: number
  commissionPct: number
  /** Share of a full year's rent, charged every year, before VAT. */
  placementPct: number
  /** Fixed amount per year, with VAT, instead of the share. */
  placementFee: number
  insurance: number
  /** Maintenance and irregular repairs, as a share of the full rent. */
  maintenancePct: number
  otherMonthly: number
  /** Saved for special levies, as a share of the normal levy. */
  levyAllowancePct: number

  rentGrowthBadPct: number
  rentGrowthPct: number
  rentGrowthGoodPct: number
  costGrowthBadPct: number
  costGrowthPct: number
  costGrowthGoodPct: number
  valueGrowthBadPct: number
  valueGrowthPct: number
  valueGrowthGoodPct: number

  hurdlePct: number

  owner: 'trust' | 'personal'
  marginalRatePct: number
  personalLossesOffset: boolean
  distributedPct: number
  trustUpfrontPct: number
  trustMonthlyPct: number
  rentCountsForTrust: boolean
  loanRatePct: number
  officialRatePct: number
  donationsExemption: number
  trustSetupCost: number
  trustAnnualCost: number
}

export interface Scenario {
  /** Added to the bond rate and the SARS official rate, in points. */
  rateChangePct: number
  /** Months without rent at the start of year 1. */
  emptyMonths: number
  /** One-off levy in month 1. */
  specialLevy: number
}

export const BASE_SCENARIO: Scenario = {
  rateChangePct: 0,
  emptyMonths: 0,
  specialLevy: 0,
}
