import { CGT, DONATIONS_TAX, TRUST_TAX_RATE } from '../config/tax'

export interface ProfitTax {
  /** Profit left after using losses from earlier years. */
  taxable: number
  distributed: number
  trustTax: number
  /** Tax the beneficiary pays on the distributed part. */
  recipientTax: number
  lossCarried: number
}

/** Losses stay in the trust and reduce its later profits only. */
export function taxTrustProfit(
  profit: number,
  lossBroughtForward: number,
  distributedPct: number,
  marginalRatePct: number,
): ProfitTax {
  const net = profit - lossBroughtForward
  const taxable = Math.max(0, net)
  const distributed = taxable * (distributedPct / 100)
  return {
    taxable,
    distributed,
    trustTax: (taxable - distributed) * TRUST_TAX_RATE,
    recipientTax: distributed * (marginalRatePct / 100),
    lossCarried: Math.max(0, -net),
  }
}

/** A negative tax is a saving on the owner's other income. */
export function taxPersonalProfit(
  profit: number,
  lossBroughtForward: number,
  marginalRatePct: number,
  offsetsOtherIncome: boolean,
): { tax: number; lossCarried: number } {
  const net = profit - lossBroughtForward
  if (net < 0 && !offsetsOtherIncome) return { tax: 0, lossCarried: -net }
  return { tax: net * (marginalRatePct / 100), lossCarried: 0 }
}

export const trustGainsTax = (gain: number): number =>
  Math.max(0, gain) * CGT.trustInclusion * TRUST_TAX_RATE

export const personalGainsTax = (gain: number, marginalRatePct: number): number =>
  Math.max(0, gain - CGT.annualExclusion) * CGT.personalInclusion * (marginalRatePct / 100)

/** Tax on this year's donation, given the taxable donations already made. */
export function donationsTax(
  donation: number,
  exemption: number,
  earlierTaxable: number,
): { taxable: number; tax: number } {
  const taxable = Math.max(0, donation - exemption)
  const lowBandLeft = Math.max(0, DONATIONS_TAX.threshold - earlierTaxable)
  const low = Math.min(taxable, lowBandLeft)
  return {
    taxable,
    tax: low * DONATIONS_TAX.rate + (taxable - low) * DONATIONS_TAX.rateAbove,
  }
}
