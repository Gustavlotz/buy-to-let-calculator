import type { Assumptions, Deal } from './types'

export const testDeal: Deal = {
  price: 1_000_000,
  rent: 10_000,
  levies: 1_500,
  rates: 700,
  isNewBuild: false,
}

/** Plain figures: no growth, no extras, personal owner. Tests override what they need. */
export const plain: Assumptions = {
  depositPct: 10,
  bondRatePct: 10.75,
  termYears: 20,
  vacancyPct: 0,
  commissionPct: 0,
  placementPct: 0,
  placementFee: 0,
  insurance: 0,
  maintenancePct: 0,
  otherMonthly: 0,
  levyAllowancePct: 0,
  rentGrowthBadPct: 0,
  rentGrowthPct: 0,
  rentGrowthGoodPct: 0,
  costGrowthBadPct: 0,
  costGrowthPct: 0,
  costGrowthGoodPct: 0,
  valueGrowthBadPct: 0,
  valueGrowthPct: 0,
  valueGrowthGoodPct: 0,
  hurdlePct: 10,
  owner: 'personal',
  marginalRatePct: 41,
  personalLossesOffset: false,
  distributedPct: 0,
  trustUpfrontPct: 30,
  trustMonthlyPct: 30,
  rentCountsForTrust: false,
  loanRatePct: 0,
  officialRatePct: 8.25,
  donationsExemption: 150_000,
  trustSetupCost: 0,
  trustAnnualCost: 0,
}

export const trust: Assumptions = { ...plain, owner: 'trust' }
