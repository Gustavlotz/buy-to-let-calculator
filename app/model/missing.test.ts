import { describe, expect, it } from 'vitest'
import { emptyDocument, emptyProperty } from './document'
import { missingFigures, missingLimits } from './missing'

describe('missingFigures', () => {
  it('lists every blank figure', () => {
    expect(missingFigures(emptyProperty())).toEqual([
      'asking price',
      'rent',
      'levies',
      'rates and taxes',
    ])
  })
  it('accepts an explicit 0', () => {
    const property = { ...emptyProperty(), price: 1_000_000, rent: 10_000, levies: 0, rates: 0 }
    expect(missingFigures(property)).toEqual([])
  })
  it('does not ask for levies without a body corporate', () => {
    const property = { ...emptyProperty(), noBodyCorporate: true }
    expect(missingFigures(property)).toEqual(['asking price', 'rent', 'rates and taxes'])
  })
})

describe('missingLimits', () => {
  const off = { ...emptyDocument().rules.limits, mustSurviveBad: false }
  const cash = 'cash available (rules)'
  const shortfall = 'maximum monthly shortfall (rules)'

  it.each([
    ['no rule', {}, ['at least one rule']],
    ['only the cash, which is not a rule', { availableCash: 1 }, ['at least one rule']],
    ['the upfront rule', { maxUpfront: 0 }, []],
    ['the shortfall rule', { maxMonthlyShortfall: 0 }, []],
    ['the return rule', { minIrrPct: 0 }, []],
    ['the reserve rule without cash', { minReserve: 0 }, [cash]],
    ['the reserve rule with cash', { minReserve: 0, availableCash: 0 }, []],
    ['the bad case rule alone', { mustSurviveBad: true }, [cash, shortfall]],
    ['the bad case rule with cash', { mustSurviveBad: true, availableCash: 0 }, [shortfall]],
    [
      'the bad case rule with a shortfall',
      { mustSurviveBad: true, maxMonthlyShortfall: 0 },
      [cash],
    ],
    [
      'the bad case rule with both',
      { mustSurviveBad: true, availableCash: 0, maxMonthlyShortfall: 0 },
      [],
    ],
  ])('checks %s', (_, limits, expected) => {
    expect(missingLimits({ ...off, ...limits })).toEqual(expected)
  })
})
