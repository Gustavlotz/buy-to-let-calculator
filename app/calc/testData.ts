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
  tariffSource: 'official',
  occupancyPct: 100,
  commissionPct: 0,
  placementFee: 0,
  insurance: 0,
  maintenance: 0,
  otherMonthly: 0,
  levyAllowance: 0,
  repairAllowance: 0,
  levyDeductible: false,
  rentGrowthPct: 0,
  costGrowthPct: 0,
  valueGrowthPct: 0,
  holdingYears: 10,
  hurdlePct: 10,
  sellingCommissionPct: 0,
  otherSellingCosts: 0,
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
