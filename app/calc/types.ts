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

  occupancyPct: number
  commissionPct: number
  /** Share of a full year's rent, charged every year, before VAT. */
  placementPct: number
  /** Fixed amount per year, with VAT, on top of the share. */
  placementFee: number
  insurance: number
  maintenance: number
  otherMonthly: number
  levyAllowance: number
  repairAllowance: number
  levyDeductible: boolean

  rentGrowthPct: number
  costGrowthPct: number
  valueGrowthPct: number

  holdingYears: number
  hurdlePct: number
  sellingCommissionPct: number
  otherSellingCosts: number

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
  /** Replaces the yearly value growth; null keeps the assumption. */
  valueGrowthPct: number | null
}

export const BASE_SCENARIO: Scenario = {
  rateChangePct: 0,
  emptyMonths: 0,
  specialLevy: 0,
  valueGrowthPct: null,
}
