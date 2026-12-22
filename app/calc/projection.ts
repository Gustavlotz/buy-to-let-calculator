import { VAT_RATE } from '../config/tax'
import { irr } from './irr'
import { LoanLedger, type LedgerEntry } from './loanLedger'
import {
  donationsTax,
  personalGainsTax,
  taxPersonalProfit,
  taxTrustProfit,
  trustGainsTax,
} from './tax'
import { BASE_SCENARIO, type Assumptions, type Deal, type Scenario } from './types'
import { loanAmount, monthlyFigures, upfrontCosts, type Upfront } from './yearOne'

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

export function project(
  deal: Deal,
  base: Assumptions,
  scenario: Scenario = BASE_SCENARIO,
): Projection {
  const a: Assumptions = {
    ...base,
    bondRatePct: Math.max(0, base.bondRatePct + scenario.rateChangePct),
    officialRatePct: Math.max(0, base.officialRatePct + scenario.rateChangePct),
    valueGrowthPct: scenario.valueGrowthPct ?? base.valueGrowthPct,
  }
  const isTrust = a.owner === 'trust'
  const years = Math.round(a.holdingYears)
  const months = years * 12
  const upfront = upfrontCosts(deal, a)
  const first = monthlyFigures(deal, a)
  const marketValue = deal.marketValue ?? deal.price

  const zeros = () => Array<number>(months + 1).fill(0)
  const propertyFlows = zeros()
  const funderFlows = zeros()
  const trustFlows = zeros()
  const ledger = new LoanLedger()
  let trustCash = 0

  /**
   * Moves money through the owner. A trust uses cash on hand first; the trust
   * and the individual then split what is missing.
   */
  function settle(month: number, amount: number, trustShare: (shortfall: number) => number): void {
    propertyFlows[month]! += amount
    if (!isTrust) {
      funderFlows[month]! += amount
      return
    }
    trustCash += amount
    if (trustCash >= 0) return
    const shortfall = -trustCash
    const fromTrust = Math.min(shortfall, Math.max(0, trustShare(shortfall)))
    trustCash = 0
    trustFlows[month]! -= fromTrust
    funderFlows[month]! -= shortfall - fromTrust
    ledger.add(month, 'contribution', shortfall - fromTrust)
  }
  /** Tax the individual pays from their own pocket. */
  function funderPays(month: number, tax: number): void {
    propertyFlows[month]! -= tax
    funderFlows[month]! -= tax
  }
  function repayFunder(month: number): void {
    const repaid = ledger.repay(month, trustCash)
    trustCash -= repaid
    funderFlows[month]! += repaid
  }
  const monthlyShare = (shortfall: number) => shortfall * (a.trustMonthlyPct / 100)

  settle(0, -upfront.total, (shortfall) => shortfall * (a.trustUpfrontPct / 100))

  const rows: YearRow[] = []
  let bond = loanAmount(deal, a)
  let losses = 0
  let taxableDonations = 0

  for (let year = 1; year <= years; year++) {
    const rentFactor = grown(a.rentGrowthPct, year - 1)
    const costFactor = grown(a.costGrowthPct, year - 1)
    const trustAdmin = isTrust ? (a.trustAnnualCost * costFactor) / 12 : 0
    const row: YearRow = {
      year,
      rent: 0,
      costs: 0,
      bondPaid: 0,
      bondInterest: 0,
      bondCapital: 0,
      cashBeforeTax: 0,
      trustAdmin: trustAdmin * 12,
      taxableProfit: 0,
      lossCarried: 0,
      tax: 0,
      cashAfterTax: 0,
      value: marketValue * grown(a.valueGrowthPct, year),
      bondBalance: 0,
      equity: 0,
      funderLoan: 0,
      deemedDonation: 0,
      donationsTax: 0,
    }
    let notDeductible = 0
    let loanInterest = 0
    const endOfYear = year * 12

    for (let month = endOfYear - 11; month <= endOfYear; month++) {
      const isEmpty = month <= scenario.emptyMonths
      const rent = isEmpty ? 0 : first.rentCollected * rentFactor
      const commission = isEmpty ? 0 : first.commission * rentFactor
      const levies =
        first.levyAllowance * costFactor + (month === 1 ? scenario.specialLevy : 0)
      const costs =
        commission + (first.runningCosts + first.repairAllowance) * costFactor + levies
      if (!a.levyDeductible) notDeductible += levies

      const interest = (bond * a.bondRatePct) / 100 / 12
      const paid = Math.min(first.bondRepayment, bond + interest)
      bond = Math.max(0, bond + interest - paid)
      if (bond < 0.005) bond = 0

      if (ledger.balance > 0) {
        const charged = (ledger.balance * a.loanRatePct) / 100 / 12
        const official = (ledger.balance * a.officialRatePct) / 100 / 12
        row.deemedDonation += Math.max(0, official - charged)
        loanInterest += charged
        ledger.add(month, 'interest', charged)
      }

      const allCosts = costs + paid + trustAdmin
      settle(month, rent - allCosts, (shortfall) =>
        a.rentCountsForTrust ? allCosts * (a.trustMonthlyPct / 100) - rent : monthlyShare(shortfall),
      )

      row.rent += rent
      row.costs += costs
      row.bondPaid += paid
      row.bondInterest += interest
      row.bondCapital += paid - interest
    }

    row.cashBeforeTax = row.rent - row.costs - row.bondPaid
    row.taxableProfit =
      row.rent -
      (row.costs - notDeductible) -
      row.bondInterest -
      (isTrust ? row.trustAdmin + loanInterest : 0)

    if (isTrust) {
      const income = taxTrustProfit(
        row.taxableProfit,
        losses,
        a.distributedPct,
        a.marginalRatePct,
      )
      losses = income.lossCarried
      settle(endOfYear, -income.trustTax, monthlyShare)
      ledger.add(endOfYear, 'distribution', income.distributed)

      const donation = donationsTax(row.deemedDonation, a.donationsExemption, taxableDonations)
      taxableDonations += donation.taxable
      row.donationsTax = donation.tax
      const funderTax =
        income.recipientTax + loanInterest * (a.marginalRatePct / 100) + donation.tax
      funderPays(endOfYear, funderTax)
      repayFunder(endOfYear)
      row.tax = income.trustTax + funderTax
    } else {
      const income = taxPersonalProfit(
        row.taxableProfit,
        losses,
        a.marginalRatePct,
        a.personalLossesOffset,
      )
      losses = income.lossCarried
      row.tax = income.tax
      funderPays(endOfYear, income.tax)
    }

    row.lossCarried = losses
    row.cashAfterTax = row.cashBeforeTax - row.trustAdmin - row.tax
    row.bondBalance = bond
    row.equity = row.value - bond
    row.funderLoan = ledger.balance
    rows.push(row)
  }

  const holdingFlows = propertyFlows.slice(1)

  const salePrice = marketValue * grown(a.valueGrowthPct, years)
  const sellingCosts =
    salePrice * (a.sellingCommissionPct / 100) * (1 + VAT_RATE) + a.otherSellingCosts
  const baseCost = deal.price + upfront.transferDuty + upfront.transferCosts
  const gain = salePrice - sellingCosts - baseCost
  let gainsTax: number
  if (isTrust) {
    const distributed = Math.max(0, gain) * (a.distributedPct / 100)
    const trustTax = trustGainsTax(gain - distributed)
    const recipientTax = personalGainsTax(distributed, a.marginalRatePct)
    gainsTax = trustTax + recipientTax
    settle(months, salePrice - sellingCosts - bond - trustTax, monthlyShare)
    ledger.add(months, 'distribution', distributed)
    funderPays(months, recipientTax)
    repayFunder(months)
  } else {
    gainsTax = personalGainsTax(gain, a.marginalRatePct)
    settle(months, salePrice - sellingCosts - bond - gainsTax, monthlyShare)
  }

  const sum = (flows: number[]) => flows.reduce((total, flow) => total + flow, 0)
  return {
    upfront,
    years: rows,
    exit: {
      salePrice,
      sellingCosts,
      bondSettled: bond,
      gain,
      gainsTax,
      netProceeds: salePrice - sellingCosts - bond - gainsTax,
    },
    propertyFlows,
    funderFlows,
    trustFlows,
    holdingFlows,
    ledger: ledger.entries,
    loanUnpaid: ledger.balance,
    trustCash,
    propertyIrr: irr(propertyFlows),
    funderIrr: irr(funderFlows),
    totalInvested:
      upfront.total + holdingFlows.reduce((total, flow) => total + Math.max(0, -flow), 0),
    profit: sum(propertyFlows),
    funderProfit: sum(funderFlows),
  }
}
