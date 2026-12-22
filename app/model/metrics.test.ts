import { describe, expect, it } from 'vitest'
import type { RuleResult } from '../calc/rules'
import { describeRule } from './metrics'

const detail = (
  key: RuleResult['key'],
  status: RuleResult['status'],
  actual: number | null,
  limit: number | null,
) => describeRule({ key, status, actual, limit }).detail.replaceAll('\u00a0', ' ')

describe('describeRule', () => {
  it.each([
    ['upfront', 'pass', 90_000, 100_000, 'R90 000, limit R100 000'],
    ['upfront', 'fail', 110_000, 100_000, 'R110 000, limit R100 000: R10 000 too much'],
    ['shortfall', 'fail', 2_500, 2_000, 'R2 500, limit R2 000: R500 too much'],
    ['irr', 'pass', 0.12, 0.1, '12,0%, minimum 10,0%'],
    ['irr', 'fail', 0.085, 0.1, '8,5%, minimum 10,0%: 1,5 points short'],
    ['irr', 'fail', null, 0.1, 'No return, minimum 10,0%'],
    ['reserve', 'incomplete', null, 50_000, 'Fill in your available cash under Rules'],
    ['reserve', 'fail', 30_000, 50_000, 'R30 000, minimum R50 000: R20 000 short'],
    ['bad', 'incomplete', null, null, 'Fill in available cash and the monthly limit under Rules'],
    ['bad', 'fail', -5_000, 0, 'Cash runs out: R5 000 short'],
    ['bad', 'pass', 5_000, 0, 'R5 000 left after covering the bad case'],
  ] as const)('%s, %s', (key, status, actual, limit, text) => {
    expect(detail(key, status, actual, limit)).toBe(text)
  })
  it('labels each rule', () => {
    expect(
      describeRule({ key: 'bad', status: 'incomplete', actual: null, limit: null }).label,
    ).toBe('Survives the bad case')
  })
})
