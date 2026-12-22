import { describe, expect, it } from 'vitest'
import {
  formatDistance,
  formatInput,
  formatMinutes,
  formatPercent,
  formatRand,
  parseNumber,
} from './format'

describe('format', () => {
  it.each([
    [0, 'R0'],
    [999, 'R999'],
    [1_000, 'R1\u00a0000'],
    [123_456, 'R123\u00a0456'],
    [1_234_567, 'R1\u00a0234\u00a0567'],
  ])('groups %d in thousands', (value, text) => {
    expect(formatRand(value)).toBe(text)
  })
  it('keeps decimals out of the grouping', () => {
    expect(formatPercent(12.345)).toBe('1\u00a0234,5%')
    expect(formatInput(-1234.5)).toBe('-1\u00a0234,5')
  })
  it.each([
    ['5.', 5],
    ['.5', 0.5],
    ['.', Number.NaN],
    ['1.2.3', Number.NaN],
    ['--5', Number.NaN],
  ])('reads "%s"', (text, value) => {
    expect(parseNumber(text)).toEqual(value)
  })
  it.each([
    [0.123, '120\u00a0m'],
    [0.994, '990\u00a0m'],
    [0.996, '1,0\u00a0km'],
    [12.34, '12,3\u00a0km'],
  ])('shows %d km as a distance', (km, text) => {
    expect(formatDistance(km)).toBe(text)
  })
  it.each([
    [59, '59\u00a0min'],
    [60, '1\u00a0h'],
    [125, '2\u00a0h 5\u00a0min'],
  ])('shows %d minutes as a time', (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text)
  })
})
