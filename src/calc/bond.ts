/** Level monthly repayment that clears the loan over the term. */
export function monthlyRepayment(loan: number, ratePct: number, years: number): number {
  const months = Math.round(years * 12)
  const rate = ratePct / 100 / 12
  if (loan <= 0) return 0
  if (rate === 0) return loan / months
  return (loan * rate) / (1 - (1 + rate) ** -months)
}
