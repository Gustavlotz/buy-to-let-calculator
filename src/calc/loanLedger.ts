export type LedgerKind = 'contribution' | 'interest' | 'distribution' | 'repayment'

export interface LedgerEntry {
  month: number
  kind: LedgerKind
  /** Repayments are negative. */
  amount: number
  balance: number
}

/**
 * What the trust owes the funder. Interest and distributions the trust has not
 * paid out are added to the balance; only repayments put cash in the funder's hands.
 */
export class LoanLedger {
  readonly entries: LedgerEntry[] = []
  balance = 0

  add(month: number, kind: Exclude<LedgerKind, 'repayment'>, amount: number): void {
    this.record(month, kind, amount)
  }

  /** Repays as much as the cash allows and returns the amount repaid. */
  repay(month: number, cash: number): number {
    const amount = Math.max(0, Math.min(cash, this.balance))
    this.record(month, 'repayment', -amount)
    return amount
  }

  private record(month: number, kind: LedgerKind, amount: number): void {
    if (amount === 0) return
    this.balance += amount
    this.entries.push({ month, kind, amount, balance: this.balance })
  }
}
