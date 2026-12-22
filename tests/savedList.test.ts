import { describe, expect, it } from 'vitest'
import { isCheckDue } from '../scripts/savedList.ts'

describe('isCheckDue', () => {
  const now = new Date('2026-12-22T10:00:00Z')

  it.each([
    ['nothing is saved', undefined, true],
    ['the last check was 29 days ago', '2026-11-23T10:00:00Z', false],
    ['the last check was 30 days ago', '2026-11-22T10:00:00Z', true],
    ['the date is unreadable', '', true],
  ])('when %s', (_case, checkedOn, due) => {
    expect(isCheckDue(checkedOn, now)).toBe(due)
  })
})
