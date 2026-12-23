/** Days are written as 2026-12-23. */
export function addMonths(day: string, months: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + months)
  return date.toISOString().slice(0, 10)
}

export const today = (): string => new Date().toISOString().slice(0, 10)
export const yearsAgo = (years: number): string => addMonths(today(), -12 * years)

/** The dates are midnight in South Africa, which is the day before in UTC. */
export const toDay = (time: number): string =>
  new Date(time + 2 * 60 * 60 * 1000).toISOString().slice(0, 10)
