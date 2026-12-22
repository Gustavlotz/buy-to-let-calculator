import { LoanLedger } from './loanLedger'

/** Cash in and out each month, index 0 being the purchase, for the property and for each payer. */
export class CashBook {
  readonly propertyFlows: number[]
  /** Only the individual's own cash. */
  readonly funderFlows: number[]
  /** Extra money the trust put in from its own funds; always zero or negative. */
  readonly trustFlows: number[]
  readonly ledger = new LoanLedger()
  trustCash = 0
  private readonly isTrust: boolean

  constructor(months: number, isTrust: boolean) {
    const zeros = () => Array<number>(months + 1).fill(0)
    this.propertyFlows = zeros()
    this.funderFlows = zeros()
    this.trustFlows = zeros()
    this.isTrust = isTrust
  }

  /**
   * Moves money through the owner. A trust uses cash on hand first; the trust
   * and the individual then split what is missing.
   */
  settle(month: number, amount: number, trustShare: (shortfall: number) => number): void {
    this.propertyFlows[month]! += amount
    if (!this.isTrust) {
      this.funderFlows[month]! += amount
      return
    }
    this.trustCash += amount
    if (this.trustCash >= 0) return
    const shortfall = -this.trustCash
    const fromTrust = Math.min(shortfall, Math.max(0, trustShare(shortfall)))
    this.trustCash = 0
    this.trustFlows[month]! -= fromTrust
    this.funderFlows[month]! -= shortfall - fromTrust
    this.ledger.add(month, 'contribution', shortfall - fromTrust)
  }

  /** Tax the individual pays from their own pocket. */
  funderPays(month: number, tax: number): void {
    this.propertyFlows[month]! -= tax
    this.funderFlows[month]! -= tax
  }

  repayFunder(month: number): void {
    const repaid = this.ledger.repay(month, this.trustCash)
    this.trustCash -= repaid
    this.funderFlows[month]! += repaid
  }
}
