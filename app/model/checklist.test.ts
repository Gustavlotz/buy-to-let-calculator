import { describe, expect, it } from 'vitest'
import {
  CHECK_KEYS,
  ESSENTIAL_KEYS,
  NO_BODY_CORPORATE,
  checklistInUse,
  describeCounts,
  describeMissing,
  describeReview,
  describeUnchecked,
  emptyChecklist,
  reviewChecklist,
  type Check,
  type CheckKey,
  type Checklist,
} from './checklist'

/** Every essential check is OK, and the others are not checked. */
function essentialsDone(changes: Partial<Record<CheckKey, Partial<Check>>> = {}): Checklist {
  const checklist = emptyChecklist()
  for (const key of ESSENTIAL_KEYS) checklist[key].status = 'ok'
  for (const key of CHECK_KEYS) Object.assign(checklist[key], changes[key])
  return checklist
}

describe('reviewChecklist', () => {
  it('has 15 essential checks and 7 others, all not checked at first', () => {
    expect(ESSENTIAL_KEYS).toHaveLength(15)
    expect(new Set(CHECK_KEYS).size).toBe(22)
    expect(reviewChecklist(emptyChecklist(), [], 'pass')).toEqual({
      verdict: 'incomplete',
      unchecked: 22,
      essentialUnchecked: 15,
      missing: ['15 essential checks'],
      concerns: 0,
      dealBreakers: 0,
    })
  })
  it.each(['inspection', 'parking'] as const)(
    'fails on a deal-breaker for %s, even with checks still to do',
    (key) => {
      const checklist = emptyChecklist()
      checklist[key].status = 'dealBreaker'
      expect(reviewChecklist(checklist, [], 'pass').verdict).toBe('fail')
      expect(
        reviewChecklist(essentialsDone({ [key]: { status: 'dealBreaker' } }), []).verdict,
      ).toBe('fail')
    },
  )
  it('fails on a failed calculator rule, before and after the checks are done', () => {
    expect(reviewChecklist(emptyChecklist(), [], 'fail').verdict).toBe('fail')
    expect(reviewChecklist(essentialsDone(), [], 'fail').verdict).toBe('fail')
  })
  it.each(ESSENTIAL_KEYS)('is incomplete while %s is not checked', (key) => {
    const checklist = essentialsDone({ [key]: { status: 'unchecked' } })
    expect(reviewChecklist(checklist, [], 'pass').verdict).toBe('incomplete')
  })
  it('passes with the other checks open', () => {
    expect(reviewChecklist(essentialsDone(), [], 'pass')).toMatchObject({
      verdict: 'pass',
      unchecked: 7,
      essentialUnchecked: 0,
      missing: [],
    })
  })
  it('is incomplete while a figure is missing, and says which', () => {
    const checklist = essentialsDone({ safety: { status: 'unchecked' } })
    const review = reviewChecklist(checklist, ['rent'])
    expect(review.verdict).toBe('incomplete')
    expect(describeMissing(review)).toBe('Missing: rent, 1 essential check')
    expect(reviewChecklist(essentialsDone(), ['rent']).verdict).toBe('incomplete')
  })
  it('still fails while a figure is missing', () => {
    const checklist = essentialsDone({ safety: { status: 'dealBreaker' } })
    const review = reviewChecklist(checklist, ['rent'])
    expect(review.verdict).toBe('fail')
    expect(describeMissing(review)).toBe('')
    expect(reviewChecklist(essentialsDone(), ['levies'], 'fail').verdict).toBe('fail')
  })
  it('passes with concerns and counts them', () => {
    const checklist = essentialsDone({
      inspection: { status: 'concern' },
      parking: { status: 'concern' },
    })
    const review = reviewChecklist(checklist, [], 'pass')
    expect(review).toMatchObject({ verdict: 'pass', concerns: 2, unchecked: 6 })
    expect(describeReview(review)).toBe('Passes, 2 concerns')
  })
  it('accepts "not applicable" with a note', () => {
    const checklist = essentialsDone({
      agmMinutes: { status: 'notApplicable', note: 'Freehold house' },
    })
    expect(reviewChecklist(checklist, [])).toMatchObject({ verdict: 'pass', unchecked: 7 })
  })
  it.each(['', '  '])('counts "not applicable" with the note "%s" as not checked', (note) => {
    const checklist = essentialsDone({ agmMinutes: { status: 'notApplicable', note } })
    expect(reviewChecklist(checklist, [])).toMatchObject({
      verdict: 'incomplete',
      unchecked: 8,
      essentialUnchecked: 1,
    })
  })
})

describe('checklistInUse', () => {
  const checklist = essentialsDone({ levyArrears: { status: 'dealBreaker', note: 'Large' } })

  it('rules out only the eight body corporate checks', () => {
    const inUse = checklistInUse({ checklist, noBodyCorporate: true })
    const ruledOut = CHECK_KEYS.filter((key) => inUse[key].status === 'notApplicable')
    expect(ruledOut).toEqual(ESSENTIAL_KEYS.slice(0, 8))
    for (const key of ruledOut) expect(inUse[key].note).toBe(NO_BODY_CORPORATE)
    expect(inUse.inspection).toEqual(checklist.inspection)
    expect(reviewChecklist(inUse, [], 'pass').verdict).toBe('pass')
  })
  it('leaves the saved checks alone', () => {
    checklistInUse({ checklist, noBodyCorporate: true })
    expect(checklist.levyArrears).toMatchObject({ status: 'dealBreaker', note: 'Large' })
    expect(checklistInUse({ checklist, noBodyCorporate: false })).toEqual(checklist)
  })
})

describe('review text', () => {
  const review = reviewChecklist(emptyChecklist(), [])
  it('names each verdict', () => {
    expect(describeReview({ ...review, verdict: 'fail' })).toBe('Fails')
    expect(describeReview(review)).toBe('Incomplete')
    expect(describeReview({ ...review, verdict: 'pass' })).toBe('Passes, no concerns')
    expect(describeReview({ ...review, verdict: 'pass', concerns: 1 })).toBe('Passes, 1 concern')
  })
  it('says how many unchecked items are essential', () => {
    expect(describeUnchecked(review)).toBe('22 (15 essential)')
    expect(describeUnchecked({ ...review, unchecked: 7, essentialUnchecked: 0 })).toBe('7')
  })
  it('mentions deal-breakers only when there are any', () => {
    expect(describeCounts(review)).toBe('22 not checked, no concerns')
    expect(describeCounts({ unchecked: 3, concerns: 1, dealBreakers: 1 })).toBe(
      '3 not checked, 1 concern, 1 deal-breaker',
    )
    expect(describeCounts({ unchecked: 0, concerns: 2, dealBreakers: 2 })).toBe(
      '0 not checked, 2 concerns, 2 deal-breakers',
    )
  })
})
