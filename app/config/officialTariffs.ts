import type { AttorneyBand, FlatBand, Source, Tariffs } from './tariffTypes.ts'

const checkedOn = '2026-12-22'

/** LSSA guideline, from 1 July 2026. The same schedule covers transfers and bonds. */
const attorney: AttorneyBand[] = [
  { over: 5_000_000, base: 68_675, perStep: 5_340, step: 1_000_000 },
  { over: 1_000_000, base: 26_275, perStep: 2_120, step: 200_000 },
  { over: 500_000, base: 15_675, perStep: 2_120, step: 100_000 },
  { over: 100_000, base: 6_875, perStep: 1_100, step: 50_000 },
  { over: 0, base: 6_875, perStep: 0, step: 1 },
]

/** Deeds Office bands that transfers and bonds share. */
const sharedDeeds: FlatBand[] = [
  { over: 15_000_000, fee: 5_818 },
  { over: 10_000_000, fee: 4_844 },
  { over: 8_000_000, fee: 4_068 },
  { over: 6_000_000, fee: 3_480 },
  { over: 4_000_000, fee: 2_922 },
  { over: 2_000_000, fee: 2_408 },
  { over: 1_000_000, fee: 1_738 },
  { over: 800_000, fee: 1_546 },
  { over: 600_000, fee: 1_346 },
  { over: 300_000, fee: 956 },
]

export const officialTariffs: Tariffs = {
  transferDuty: [
    { over: 13_310_000, base: 1_241_456, rate: 0.13 },
    { over: 2_994_800, base: 106_784, rate: 0.11 },
    { over: 2_329_300, base: 53_544, rate: 0.08 },
    { over: 1_663_800, base: 13_614, rate: 0.06 },
    { over: 1_210_000, base: 0, rate: 0.03 },
  ],
  transferFee: attorney,
  bondFee: attorney,
  deedsTransfer: [
    { over: 20_000_000, fee: 7_751 },
    ...sharedDeeds,
    { over: 200_000, fee: 727 },
    { over: 100_000, fee: 114 },
    { over: 0, fee: 50 },
  ],
  deedsBond: [
    { over: 30_000_000, fee: 9_690 },
    { over: 20_000_000, fee: 6_781 },
    ...sharedDeeds,
    { over: 150_000, fee: 727 },
    { over: 0, fee: 561 },
  ],
  transferSundries: 2_200,
  bondSundries: 2_200,
}

export const officialTariffSources: Source[] = [
  {
    what: 'Transfer duty',
    value: '2026/27 table',
    source: 'SARS',
    url: 'https://www.sars.gov.za/tax-rates/transfer-duty/',
    checkedOn,
    recheckOn: '2027-03-01',
  },
  {
    what: 'Attorney fees',
    value: 'Guideline from 1 July 2026',
    source: 'Law Society of South Africa',
    url: 'https://www.lssa.org.za/wp-content/uploads/2026/06/CONVEYANCING-FEE-GUIDELINES-2026-FINAL.pdf',
    checkedOn,
    recheckOn: '2027-07-01',
    note: 'A guideline: attorneys may charge more or less.',
  },
  {
    what: 'Deeds Office fees',
    value: 'From 1 April 2026',
    source: 'MortgageCalculator.co.za',
    url: 'https://mortgagecalculator-za.pages.dev/guides/deeds-office-fees',
    checkedOn,
    recheckOn: '2027-04-01',
    note: 'A copy of the gazetted table, not the gazette itself. Check against the gazette.',
  },
  {
    what: 'Attorney sundries',
    value: 'R2 200 each for transfer and bond',
    source: 'Estimate',
    url: 'https://riskestate.com/buy-to-let-calculator',
    checkedOn,
    note: 'Not published. Worked back from the Risk Estate calculator totals.',
  },
]
