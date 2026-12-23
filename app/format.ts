const NBSP = '\u00a0'
const MINUS = '\u2212'

function group(value: number, decimals: number): string {
  const [whole = '', fraction] = Math.abs(value).toFixed(decimals).split('.')
  const thousands: string[] = []
  for (let end = whole.length; end > 0; end -= 3) {
    thousands.unshift(whole.slice(Math.max(0, end - 3), end))
  }
  const grouped = thousands.join(NBSP)
  const text = fraction ? `${grouped},${fraction}` : grouped
  return value < 0 && Number(value.toFixed(decimals)) !== 0 ? MINUS + text : text
}

/** "R1 000" or "−R1 000". */
export function formatRand(value: number): string {
  const text = group(value, 0)
  return text.startsWith(MINUS) ? `${MINUS}R${text.slice(1)}` : `R${text}`
}

/** "326 600", rounded to hundreds because the counts are estimates. */
export const formatCount = (value: number): string => group(Math.round(value / 100) * 100, 0)

/** "11,7". */
export const formatRate = (value: number): string => group(value, 1)

/** Whether formatted text reads as negative, so a rounded zero does not. */
export const isNegative = (text: string): boolean => text.startsWith(MINUS)

/** "R1,2m" or "R850k", for chart axes. */
export function formatShortRand(value: number): string {
  const size = Math.abs(value)
  const sign = value < 0 ? MINUS : ''
  const trim = (n: number) => String(Number(n.toFixed(2))).replace('.', ',')
  if (size >= 1_000_000) return `${sign}R${trim(size / 1_000_000)}m`
  if (size >= 1_000) return `${sign}R${trim(size / 1_000)}k`
  return `${sign}R${trim(size)}`
}

/** Takes a fraction: 0.107 becomes "10,7%". */
export const formatPercent = (fraction: number): string => `${group(fraction * 100, 1)}%`

/** A return, or "None" when the cash flows have no IRR. */
export const formatReturn = (value: number | null): string =>
  value === null ? 'None' : formatPercent(value)

/** "850 m" or "1,2 km". */
export function formatDistance(km: number): string {
  const metres = Math.round(km * 100) * 10
  return metres < 1000 ? `${metres}${NBSP}m` : `${group(km, 1)}${NBSP}km`
}

/** "35 min" or "1 h 5 min". */
export function formatMinutes(minutes: number): string {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60]
  if (hours === 0) return `${rest}${NBSP}min`
  return rest === 0 ? `${hours}${NBSP}h` : `${hours}${NBSP}h ${rest}${NBSP}min`
}

/** Today where the user is, such as "2026-12-23". */
export function localToday(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

/** "2026-12-23" becomes "23 Dec 2026". */
export const formatDay = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-ZA', { timeZone: 'UTC', dateStyle: 'medium' })

/** "2026-12-23" becomes "Dec 2026". */
export const formatMonth = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-ZA', {
    timeZone: 'UTC',
    month: 'short',
    year: 'numeric',
  })

/** Plain number for a text field: 10.75 becomes "10,75". */
export function formatInput(value: number | null): string {
  if (value === null) return ''
  const decimals = Number.isInteger(value) ? 0 : 2
  return group(value, decimals)
    .replace(MINUS, '-')
    .replace(/(,\d)0$/, '$1')
}

/** Accepts "950 000", "R950,000" and "10,75". Null means blank, NaN means invalid. */
export function parseNumber(text: string): number | null {
  let clean = text.replaceAll(/[\s\u00a0R%]/gi, '').replace(MINUS, '-')
  if (clean === '') return null
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(clean)) clean = clean.replaceAll(',', '')
  else clean = clean.replace(',', '.')
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(clean) ? Number(clean) : Number.NaN
}

export function errorText(error: unknown): string {
  if (error instanceof Error) return error.message
  return typeof error === 'string' ? error : 'Unknown problem'
}
