import { VAT_RATE } from '../config/tax'
import { CashBook } from './cashBook'
import { irr } from './irr'
import type { LedgerEntry } from './loanLedger'
import {
  donationsTax,
  personalGainsTax,
  taxPersonalProfit,
  taxTrustProfit,
  trustGainsTax,
} from './tax'
import { BASE_SCENARIO, type Assumptions, type Deal, type Scenario } from './types'
import {
  loanAmount,
  monthlyFigures,
  upfrontCosts,
  type MonthlyFigures,
  type Upfront,
} from './yearOne'

export interface YearRow {
  year: number
  rent: number
  /** Everything paid each month except the bond. */
  costs: number
  bondPaid: number
  bondInterest: number
  bondCapital: number
  cashBeforeTax: number
  trustAdmin: number
  /** Taxable profit for the year, before earlier losses. */
  taxableProfit: number
  lossCarried: number
  /** Income tax by the trust and the individual, plus donations tax. */
  tax: number
  cashAfterTax: number
  value: number
  bondBalance: number
  equity: number
  funderLoan: number
  deemedDonation: number
  donationsTax: number
}

export interface Exit {
  salePrice: number
  sellingCosts: number
  bondSettled: number
  gain: number
  gainsTax: number
  netProceeds: number
}

export interface Projection {
  upfront: Upfront
  years: YearRow[]
  exit: Exit
  /** Monthly cash, index 0 being the purchase. Includes every tax and the sale. */
  propertyFlows: number[]
  /** Only the individual's own cash. */
  funderFlows: number[]
  /** Extra money the trust put in from its own funds; always zero or negative. */
  trustFlows: number[]
  /** Property cash each month from month 1, before the sale. */
  holdingFlows: number[]
  ledger: LedgerEntry[]
  loanUnpaid: number
  /** Cash still in the trust at the end. */
  trustCash: number
  propertyIrr: number | null
  funderIrr: number | null
  totalInvested: number
  profit: number
  funderProfit: number
}

const grown = (pct: number, years: number): number => (1 + pct / 100) ** years

const sum = (flows: number[]): number => flows.reduce((total, flow) => total + flow, 0)

/** What carries over from one month or year to the next. */
interface Run {
  a: Assumptions
  isTrust: boolean
  scenario: Scenario
  first: MonthlyFigures
  cash: CashBook
  bond: number
  losses: number
  taxableDonations: number
}

const monthlyShare =
  ({ a }: Run) =>
  (shortfall: number): number =>
    shortfall * (a.trustMonthlyPct / 100)

const underScenario = (base: Assumptions, scenario: Scenario): Assumptions => ({
  ...base,
  bondRatePct: Math.max(0, base.bondRatePct + scenario.rateChangePct),
  officialRatePct: Math.max(0, base.officialRatePct + scenario.rateChangePct),
  valueGrowthPct: scenario.valueGrowthPct ?? base.valueGrowthPct,
})

function payBond(run: Run): { interest: number; paid: number } {
  const interest = (run.bond * run.a.bondRatePct) / 100 / 12
  const paid = Math.min(run.first.bondRepayment, run.bond + interest)
  run.bond = Math.max(0, run.bond + interest - paid)
  if (run.bond < 0.005) run.bond = 0
  return { interest, paid }
}

/** Adds a month's interest to the funder's loan. */
function chargeLoan({ a, cash }: Run, month: number): { charged: number; deemedDonation: number } {
  const { balance } = cash.ledger
  if (balance <= 0) return { charged: 0, deemedDonation: 0 }
  const charged = (balance * a.loanRatePct) / 100 / 12
  const official = (balance * a.officialRatePct) / 100 / 12
  cash.ledger.add(month, 'interest', charged)
  return { charged, deemedDonation: Math.max(0, official - charged) }
}

/** Runs a year's months, adding them to the row. Returns what the tax needs besides the row. */
function runMonths(run: Run, row: YearRow): { notDeductible: number; loanInterest: number } {
  const { a, cash, first, scenario } = run
  const rentFactor = grown(a.rentGrowthPct, row.year - 1)
  const costFactor = grown(a.costGrowthPct, row.year - 1)
  const trustAdmin = run.isTrust ? (a.trustAnnualCost * costFactor) / 12 : 0
  row.trustAdmin = trustAdmin * 12
  const endOfYear = row.year * 12
  let notDeductible = 0
  let loanInterest = 0

  for (let month = endOfYear - 11; month <= endOfYear; month++) {
    const isEmpty = month <= scenario.emptyMonths
    const rent = isEmpty ? 0 : first.rentCollected * rentFactor
    const commission = isEmpty ? 0 : first.commission * rentFactor
    const levies = first.levyAllowance * costFactor + (month === 1 ? scenario.specialLevy : 0)
    const placement = first.placement * rentFactor
    const costs =
      commission + placement + (first.runningCosts + first.repairAllowance) * costFactor + levies
    if (!a.levyDeductible) notDeductible += levies

    const { interest, paid } = payBond(run)
    const { charged, deemedDonation } = chargeLoan(run, month)
    row.deemedDonation += deemedDonation
    loanInterest += charged

    const allCosts = costs + paid + trustAdmin
    const trustShare = a.rentCountsForTrust
      ? () => allCosts * (a.trustMonthlyPct / 100) - rent
      : monthlyShare(run)
    cash.settle(month, rent - allCosts, trustShare)

    row.rent += rent
    row.costs += costs
    row.bondPaid += paid
    row.bondInterest += interest
    row.bondCapital += paid - interest
  }
  return { notDeductible, loanInterest }
}

function taxTrustYear(run: Run, row: YearRow, loanInterest: number): void {
  const { a, cash } = run
  const endOfYear = row.year * 12
  const income = taxTrustProfit(row.taxableProfit, run.losses, a.distributedPct, a.marginalRatePct)
  run.losses = income.lossCarried
  cash.settle(endOfYear, -income.trustTax, monthlyShare(run))
  cash.ledger.add(endOfYear, 'distribution', income.distributed)

  const donation = donationsTax(row.deemedDonation, a.donationsExemption, run.taxableDonations)
  run.taxableDonations += donation.taxable
  row.donationsTax = donation.tax
  const funderTax = income.recipientTax + loanInterest * (a.marginalRatePct / 100) + donation.tax
  cash.funderPays(endOfYear, funderTax)
  cash.repayFunder(endOfYear)
  row.tax = income.trustTax + funderTax
}

function taxPersonalYear(run: Run, row: YearRow): void {
  const { a, cash } = run
  const income = taxPersonalProfit(
    row.taxableProfit,
    run.losses,
    a.marginalRatePct,
    a.personalLossesOffset,
  )
  run.losses = income.lossCarried
  row.tax = income.tax
  cash.funderPays(row.year * 12, income.tax)
}

function runYear(run: Run, year: number, marketValue: number): YearRow {
  const row: YearRow = {
    year,
    rent: 0,
    costs: 0,
    bondPaid: 0,
    bondInterest: 0,
    bondCapital: 0,
    cashBeforeTax: 0,
    trustAdmin: 0,
    taxableProfit: 0,
    lossCarried: 0,
    tax: 0,
    cashAfterTax: 0,
    value: marketValue * grown(run.a.valueGrowthPct, year),
    bondBalance: 0,
    equity: 0,
    funderLoan: 0,
    deemedDonation: 0,
    donationsTax: 0,
  }
  const { notDeductible, loanInterest } = runMonths(run, row)
  row.cashBeforeTax = row.rent - row.costs - row.bondPaid
  row.taxableProfit =
    row.rent -
    (row.costs - notDeductible) -
    row.bondInterest -
    (run.isTrust ? row.trustAdmin + loanInterest : 0)

  if (run.isTrust) taxTrustYear(run, row, loanInterest)
  else taxPersonalYear(run, row)

  row.lossCarried = run.losses
  row.cashAfterTax = row.cashBeforeTax - row.trustAdmin - row.tax
  row.bondBalance = run.bond
  row.equity = row.value - run.bond
  row.funderLoan = run.cash.ledger.balance
  return row
}

function sell(run: Run, month: number, salePrice: number, baseCost: number): Exit {
  const { a, bond, cash } = run
  const sellingCosts =
    salePrice * (a.sellingCommissionPct / 100) * (1 + VAT_RATE) + a.otherSellingCosts
  const gain = salePrice - sellingCosts - baseCost
  let gainsTax: number
  if (run.isTrust) {
    const distributed = Math.max(0, gain) * (a.distributedPct / 100)
    const trustTax = trustGainsTax(gain - distributed)
    const recipientTax = personalGainsTax(distributed, a.marginalRatePct)
    gainsTax = trustTax + recipientTax
    cash.settle(month, salePrice - sellingCosts - bond - trustTax, monthlyShare(run))
    cash.ledger.add(month, 'distribution', distributed)
    cash.funderPays(month, recipientTax)
    cash.repayFunder(month)
  } else {
    gainsTax = personalGainsTax(gain, a.marginalRatePct)
    cash.settle(month, salePrice - sellingCosts - bond - gainsTax, monthlyShare(run))
  }
  return {
    salePrice,
    sellingCosts,
    bondSettled: bond,
    gain,
    gainsTax,
    netProceeds: salePrice - sellingCosts - bond - gainsTax,
  }
}

export function project(
  deal: Deal,
  base: Assumptions,
  scenario: Scenario = BASE_SCENARIO,
): Projection {
  const a = underScenario(base, scenario)
  const isTrust = a.owner === 'trust'
  const holdingYears = Math.round(a.holdingYears)
  const months = holdingYears * 12
  const upfront = upfrontCosts(deal, a)
  const marketValue = deal.marketValue ?? deal.price
  const cash = new CashBook(months, isTrust)
  const run: Run = {
    a,
    isTrust,
    scenario,
    first: monthlyFigures(deal, a),
    cash,
    bond: loanAmount(deal, a),
    losses: 0,
    taxableDonations: 0,
  }

  cash.settle(0, -upfront.total, (shortfall) => shortfall * (a.trustUpfrontPct / 100))
  const years = Array.from({ length: holdingYears }, (_, index) =>
    runYear(run, index + 1, marketValue),
  )
  const holdingFlows = cash.propertyFlows.slice(1)
  const exit = sell(
    run,
    months,
    marketValue * grown(a.valueGrowthPct, holdingYears),
    deal.price + upfront.transferDuty + upfront.transferCosts,
  )

  return {
    upfront,
    years,
    exit,
    propertyFlows: cash.propertyFlows,
    funderFlows: cash.funderFlows,
    trustFlows: cash.trustFlows,
    holdingFlows,
    ledger: cash.ledger.entries,
    loanUnpaid: cash.ledger.balance,
    trustCash: cash.trustCash,
    propertyIrr: irr(cash.propertyFlows),
    funderIrr: irr(cash.funderFlows),
    totalInvested:
      upfront.total + holdingFlows.reduce((total, flow) => total + Math.max(0, -flow), 0),
    profit: sum(cash.propertyFlows),
    funderProfit: sum(cash.funderFlows),
  }
}
