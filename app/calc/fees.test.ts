import { describe, expect, it } from 'vitest'
import { TARIFFS } from '../config/tariffs'
import { monthlyRepayment } from './bond'
import { attorneyFee, flatFee, transferDuty } from './fees'

const { official, property24 } = TARIFFS

describe('transfer duty', () => {
  it.each([
    [0, 0],
    [1_210_000, 0],
    [1_500_000, 8_700],
    [1_663_800, 13_614],
    [2_000_000, 33_786],
    [2_329_300, 53_544],
    [2_994_800, 106_784],
    [13_310_000, 1_241_456],
  ])('on R%i is R%i in both tariff tables', (price, duty) => {
    expect(transferDuty(official, price)).toBeCloseTo(duty, 0)
    expect(transferDuty(property24, price)).toBeCloseTo(duty, 0)
  })
})

describe('attorney and Deeds Office fees', () => {
  it('charges a full step for part of a step', () => {
    expect(attorneyFee(official.transferFee, 100_000)).toBe(6_875)
    expect(attorneyFee(official.transferFee, 100_001)).toBe(7_975)
    expect(attorneyFee(official.transferFee, 1_000_000)).toBe(26_275)
    expect(attorneyFee(official.transferFee, 1_200_001)).toBe(30_515)
    expect(attorneyFee(official.transferFee, 5_000_000)).toBe(68_675)
  })
  it('charges nothing without a loan', () => {
    expect(attorneyFee(official.bondFee, 0)).toBe(0)
    expect(flatFee(official.deedsBond, 0)).toBe(0)
  })
  it('uses the right Deeds Office band', () => {
    expect(flatFee(official.deedsTransfer, 1_000_000)).toBe(1_546)
    expect(flatFee(official.deedsTransfer, 1_000_001)).toBe(1_738)
    expect(flatFee(property24.deedsTransfer, 1_000_000)).toBe(1_464)
  })
})

describe('bond repayment', () => {
  it('is about R10 152 on R1 million at 10.75% over 240 months', () => {
    expect(Math.round(monthlyRepayment(1_000_000, 10.75, 20))).toBe(10_152)
  })
  it('divides the loan evenly at zero interest', () => {
    expect(monthlyRepayment(240_000, 0, 20)).toBe(1_000)
  })
  it('is zero without a loan', () => {
    expect(monthlyRepayment(0, 10.75, 20)).toBe(0)
  })
})
