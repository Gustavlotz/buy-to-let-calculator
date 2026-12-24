import type { Source } from './tariffTypes'

const checkedOn = '2026-12-22'
/** From https://www.resbank.co.za/en/home/what-we-do/monetary-policy/monetary-policy-committee */
const nextRepoDecision = '2027-01-28'
const nextTaxYear = '2027-03-01'

export const VAT_RATE = 0.15

/** National Credit Act cap on a mortgage initiation fee, before VAT. */
export const INITIATION_FEE = { base: 1_100, rateAbove: 0.1, above: 10_000, cap: 5_250 }

/** Prime lending rate, %. */
export const PRIME_RATE = 10.75
/** SARS official rate of interest from 1 October 2026 (repo rate + 1), %. */
export const OFFICIAL_RATE = 8.25

/** Personal marginal rates for 1 March 2026 to 28 February 2027, %. */
export const MARGINAL_RATES: { rate: number; over: number }[] = [
  { rate: 18, over: 0 },
  { rate: 26, over: 245_100 },
  { rate: 31, over: 383_100 },
  { rate: 36, over: 530_200 },
  { rate: 39, over: 695_800 },
  { rate: 41, over: 887_000 },
  { rate: 45, over: 1_878_600 },
]
/** Losses on residential letting can be ring-fenced (s20A) from this marginal rate, %. */
export const RING_FENCE_RATE = 39

export const TRUST_TAX_RATE = 0.45

export const DONATIONS_TAX = {
  annualExemption: 150_000,
  rate: 0.2,
  threshold: 30_000_000,
  rateAbove: 0.25,
}

const budgetGuide =
  'https://www.treasury.gov.za/documents/national%20budget/2026/sars/Budget%202026%20Tax%20guide.pdf'

export const TAX_SOURCES: Source[] = [
  {
    what: 'Prime rate',
    value: '10,75%',
    source: 'South African Reserve Bank',
    url: 'https://www.resbank.co.za/en/home/what-we-do/statistics/key-statistics/current-market-rates',
    checkedOn: '2026-12-24',
    recheckOn: nextRepoDecision,
  },
  {
    what: 'Official interest rate',
    value: '8,25% from 1 October 2026',
    source: 'SARS Table 3',
    url: 'https://www.sars.gov.za/legal-pub-irt-03-interest-rates-table-3',
    checkedOn,
    recheckOn: nextRepoDecision,
  },
  {
    what: 'Personal tax brackets',
    value: '18% to 45%, 2027 tax year',
    source: 'SARS',
    url: 'https://www.sars.gov.za/tax-rates/income-tax/rates-of-tax-for-individuals/',
    checkedOn,
    recheckOn: nextTaxYear,
  },
  {
    what: 'Trust income tax',
    value: '45%',
    source: 'Budget 2026 tax guide',
    url: budgetGuide,
    checkedOn,
    recheckOn: nextTaxYear,
  },
  {
    what: 'Donations tax',
    value: '20%, or 25% above R30 million; R150 000 a year exempt',
    source: 'Budget 2026 tax guide',
    url: budgetGuide,
    checkedOn,
    recheckOn: nextTaxYear,
  },
  {
    what: 'Bank initiation fee',
    value: 'R6 037,50 at most, with VAT',
    source: 'Nedbank 2026 fees',
    url: 'https://business.nedbank.co.za/content/dam/nedbank/pdfs/rates-and-fees/sbs-asset-related-fees-2026.pdf',
    checkedOn,
    recheckOn: '2027-01-01',
  },
]
