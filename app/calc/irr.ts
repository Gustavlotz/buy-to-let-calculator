/** Present value of monthly flows; index 0 is today. */
export function presentValue(flows: number[], yearlyRate: number): number {
  const monthly = (1 + yearlyRate) ** (1 / 12)
  let factor = 1
  let total = 0
  for (const flow of flows) {
    total += flow / factor
    factor *= monthly
  }
  return total
}

/**
 * Effective yearly return on monthly flows, as a fraction. Null when there is
 * none: the flows never change sign, or the return is outside -99% to 1000%.
 */
export function irr(flows: number[]): number | null {
  if (!flows.some((f) => f > 0) || !flows.some((f) => f < 0)) return null
  let low = -0.99
  let high = 10
  const lowValue = presentValue(flows, low)
  if (lowValue * presentValue(flows, high) > 0) return null
  for (let i = 0; i < 80; i++) {
    const middle = (low + high) / 2
    if (presentValue(flows, middle) * lowValue > 0) low = middle
    else high = middle
  }
  return (low + high) / 2
}
