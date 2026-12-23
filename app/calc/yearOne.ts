import { INITIATION_FEE, VAT_RATE } from '../config/tax'
import { officialTariffs as tariffs } from '../config/officialTariffs'
import { monthlyRepayment } from './bond'
import { attorneyFee, flatFee, transferDuty } from './fees'
import type { Assumptions, Deal } from './types'

const withVat = (amount: number): number => amount * (1 + VAT_RATE)

export interface Upfront {
  deposit: number
  transferDuty: number
  transferCosts: number
  bondCosts: number
  trustSetup: number
  total: number
}

export const loanAmount = (deal: Deal, a: Assumptions): number =>
  deal.price * (1 - a.depositPct / 100)

export function upfrontCosts(deal: Deal, a: Assumptions): Upfront {
  const { price } = deal
  const loan = loanAmount(deal, a)
  const deposit = price - loan
  const duty = deal.isNewBuild ? 0 : transferDuty(tariffs, price)
  const transferCosts =
    withVat(attorneyFee(tariffs.transferFee, price)) +
    flatFee(tariffs.deedsTransfer, price) +
    tariffs.transferSundries
  const initiation = Math.min(
    INITIATION_FEE.base + INITIATION_FEE.rateAbove * Math.max(0, loan - INITIATION_FEE.above),
    INITIATION_FEE.cap,
  )
  const bondCosts =
    loan > 0
      ? withVat(attorneyFee(tariffs.bondFee, loan)) +
        flatFee(tariffs.deedsBond, loan) +
        tariffs.bondSundries +
        withVat(initiation)
      : 0
  const trustSetup = a.owner === 'trust' ? a.trustSetupCost : 0
  return {
    deposit,
    transferDuty: duty,
    transferCosts,
    bondCosts,
    trustSetup,
    total: deposit + duty + transferCosts + bondCosts + trustSetup,
  }
}

/** One ordinary month in year 1, before tax and trust administration. */
export interface MonthlyFigures {
  rentCollected: number
  commission: number
  /** The share of rent only. It is also due in months without rent. */
  placement: number
  /** Levies, rates, insurance, maintenance, other costs and the fixed placement fee. */
  runningCosts: number
  repairAllowance: number
  levyAllowance: number
  bondRepayment: number
  cashFlow: number
}

export function monthlyFigures(deal: Deal, a: Assumptions): MonthlyFigures {
  const rentCollected = deal.rent * (a.occupancyPct / 100)
  const commission = withVat(rentCollected * (a.commissionPct / 100))
  const placement = withVat(deal.rent * (a.placementPct / 100))
  const runningCosts =
    deal.levies + deal.rates + a.insurance + a.maintenance + a.otherMonthly + a.placementFee / 12
  const { repairAllowance, levyAllowance } = a
  const bondRepayment = monthlyRepayment(loanAmount(deal, a), a.bondRatePct, a.termYears)
  return {
    rentCollected,
    commission,
    placement,
    runningCosts,
    repairAllowance,
    levyAllowance,
    bondRepayment,
    cashFlow:
      rentCollected -
      commission -
      placement -
      runningCosts -
      repairAllowance -
      levyAllowance -
      bondRepayment,
  }
}

export interface YearOneRatios {
  grossYield: number
  netYield: number
  /** Null when no rent could cover the costs, for example at 0% occupancy. */
  breakEvenRent: number | null
}

export function yearOneRatios(deal: Deal, a: Assumptions, month: MonthlyFigures): YearOneRatios {
  const keptPerRand =
    (a.occupancyPct / 100) * (1 - withVat(a.commissionPct / 100)) - withVat(a.placementPct / 100)
  const costs =
    month.runningCosts + month.repairAllowance + month.levyAllowance + month.bondRepayment
  return {
    grossYield: (deal.rent * 12) / deal.price,
    netYield: ((month.cashFlow + month.bondRepayment) * 12) / deal.price,
    breakEvenRent: keptPerRand > 0 ? costs / keptPerRand : null,
  }
}
