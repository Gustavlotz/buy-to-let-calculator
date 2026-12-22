import { describe, expect, it } from 'vitest'
import snapshot from './property24.json'
import { toTariffs } from './property24.ts'

describe('toTariffs', () => {
  it('puts the highest band first', () => {
    const over = toTariffs(snapshot.data).transferDuty.map((band) => band.over)
    expect(over).toEqual([...over].sort((a, b) => b - a))
  })
  it.each([-1, Number.POSITIVE_INFINITY])('refuses %s as a fee', (value) => {
    expect(() => toTariffs({ ...snapshot.data, BondApplicationFeesTotal: value })).toThrow(
      'Property24 sent an unexpected value',
    )
  })
  it('refuses an empty table', () => {
    expect(() => toTariffs({ ...snapshot.data, BondFeeBrackets: [] })).toThrow(
      'Property24 sent an empty table',
    )
  })
})
