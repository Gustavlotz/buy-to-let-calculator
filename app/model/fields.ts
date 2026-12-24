import type { Assumptions } from '../calc/types'
import { DONATIONS_TAX, MARGINAL_RATES, OFFICIAL_RATE, PRIME_RATE } from '../config/tax'

export type AssumptionKey = keyof Assumptions
type KeysOf<T> = {
  [K in AssumptionKey]: Assumptions[K] extends T ? K : never
}[AssumptionKey]

export interface NumberLimits {
  unit: 'R' | '%' | 'years' | 'months' | 'points' | 'homes' | 'days' | 'm²'
  min: number
  max: number
  whole?: boolean
}
interface Common {
  label: string
  hint?: string
  /** The default is a stand-in that the owner still has to confirm. */
  placeholder?: boolean
  /** Shown only for this kind of owner. */
  owner?: Assumptions['owner']
}
export interface NumberSetting extends Common, NumberLimits {
  kind: 'number'
  key: KeysOf<number>
}
export interface ChoiceSetting extends Common {
  kind: 'choice'
  key: Exclude<AssumptionKey, KeysOf<number>> | 'marginalRatePct'
  options: { value: string | boolean | number; label: string }[]
}
export type Setting = NumberSetting | ChoiceSetting

const yesNo = [
  { value: true, label: 'Yes' },
  { value: false, label: 'No' },
]
const amount = { kind: 'number', unit: 'R', min: 0, max: 10_000_000 } as const
const share = { kind: 'number', unit: '%', min: 0, max: 100 } as const
const growth = { kind: 'number', unit: '%', min: -20, max: 30, placeholder: true } as const
const rate = { kind: 'number', unit: '%', min: 0, max: 40 } as const

/** From https://www.payprop.com/blog/how-agency-fees-are-changing-in-south-africa (14 May 2026). */
const FEE_NOTE =
  'PayProp average, not a quote. PayProp does not say if that includes VAT, so VAT is added.'
export const AVERAGE_FEES = [
  { key: 'commissionPct', name: 'management commission' },
  { key: 'placementPct', name: 'placement fee' },
] as const

export const SETTING_GROUPS: { title: string; settings: Setting[] }[] = [
  {
    title: 'Purchase and bond',
    settings: [
      { ...share, key: 'depositPct', label: 'Deposit', placeholder: true },
      { ...rate, key: 'bondRatePct', label: 'Bond rate', hint: 'Default is prime.' },
      {
        kind: 'number',
        unit: 'years',
        min: 1,
        max: 40,
        whole: true,
        key: 'termYears',
        label: 'Bond term',
        hint: 'The projection runs this long.',
      },
      {
        ...rate,
        key: 'hurdlePct',
        label: 'Comparison return',
        hint: 'What this cash could earn elsewhere, after tax. Sets the maximum offer.',
        placeholder: true,
      },
    ],
  },
  {
    title: 'Letting and running costs',
    settings: [
      {
        ...share,
        key: 'commissionPct',
        label: 'Management commission, before VAT',
        hint: `Share of rent collected. The default of 10% is a ${FEE_NOTE}`,
      },
      {
        ...share,
        key: 'placementPct',
        label: 'Placement fee, before VAT',
        hint: `Share of a year's rent, charged every year. Entering it sets the fixed fee to R0. The default of 7,3% is a ${FEE_NOTE}`,
      },
      {
        ...amount,
        key: 'placementFee',
        label: 'Fixed placement fee per year, with VAT',
        hint: 'Used instead of the share above. Entering it sets the share to 0%.',
      },
      {
        ...share,
        key: 'vacancyPct',
        label: 'Vacancy',
        hint: 'Share of the year. 8% is about one empty month.',
        placeholder: true,
      },
      {
        ...share,
        key: 'maintenancePct',
        label: 'Maintenance and irregular repairs',
        hint: 'Share of rent, also due while the property is empty.',
        placeholder: true,
      },
      {
        ...share,
        key: 'levyAllowancePct',
        label: 'Special levy allowance',
        hint: 'Share of the monthly levy. Not deducted from taxable profit.',
        placeholder: true,
      },
      {
        ...amount,
        key: 'insurance',
        label: 'Insurance per month',
        hint: 'From the quote.',
        placeholder: true,
      },
      { ...amount, key: 'otherMonthly', label: 'Other costs per month', placeholder: true },
    ],
  },
  {
    title: 'Growth per year',
    settings: [
      { ...growth, key: 'rentGrowthBadPct', label: 'Rent, bad case' },
      { ...growth, key: 'rentGrowthPct', label: 'Rent, normal case' },
      { ...growth, key: 'rentGrowthGoodPct', label: 'Rent, good case' },
      { ...growth, key: 'costGrowthBadPct', label: 'Costs, bad case' },
      { ...growth, key: 'costGrowthPct', label: 'Costs, normal case' },
      { ...growth, key: 'costGrowthGoodPct', label: 'Costs, good case' },
      { ...growth, key: 'valueGrowthBadPct', label: 'Property value, bad case' },
      { ...growth, key: 'valueGrowthPct', label: 'Property value, normal case' },
      { ...growth, key: 'valueGrowthGoodPct', label: 'Property value, good case' },
    ],
  },
  {
    title: 'Ownership and tax',
    settings: [
      {
        kind: 'choice',
        key: 'owner',
        label: 'Owner',
        options: [
          { value: 'trust', label: 'Trust' },
          { value: 'personal', label: 'Individual' },
        ],
      },
      {
        kind: 'choice',
        key: 'marginalRatePct',
        label: "Individual's marginal tax rate",
        hint: 'By yearly taxable income, 2027 tax year.',
        placeholder: true,
        options: MARGINAL_RATES.map(({ rate: value, over }) => ({
          value,
          label: over ? `${value}% (above R${over.toLocaleString('en-ZA')})` : `${value}%`,
        })),
      },
      {
        kind: 'choice',
        key: 'personalLossesOffset',
        label: 'Set losses against other income',
        hint: 'Off carries losses forward, as when SARS ring-fences them.',
        owner: 'personal',
        options: yesNo,
      },
      {
        ...share,
        key: 'distributedPct',
        label: 'Trust profit distributed',
        hint: "Taxed at the individual's rate. Any part kept is taxed at 45%.",
        owner: 'trust',
      },
      {
        ...amount,
        key: 'trustSetupCost',
        label: 'Trust setup cost',
        hint: 'R0 when the trust already exists.',
        owner: 'trust',
      },
      {
        ...amount,
        key: 'trustAnnualCost',
        label: 'Trust admin cost per year',
        placeholder: true,
        owner: 'trust',
      },
    ],
  },
  {
    title: 'Trust funding and loan',
    settings: [
      {
        ...share,
        key: 'trustUpfrontPct',
        label: "Trust's share of upfront costs",
        hint: 'The individual lends the trust the rest.',
        placeholder: true,
        owner: 'trust',
      },
      {
        ...share,
        key: 'trustMonthlyPct',
        label: "Trust's share of monthly shortfalls",
        hint: 'The individual lends the trust the rest.',
        placeholder: true,
        owner: 'trust',
      },
      {
        kind: 'choice',
        key: 'rentCountsForTrust',
        label: "Rent counts towards the trust's share",
        hint: 'No: rent comes off first and only the shortfall is split.',
        owner: 'trust',
        options: yesNo,
      },
      {
        ...rate,
        key: 'loanRatePct',
        label: 'Interest charged on the loan',
        placeholder: true,
        owner: 'trust',
      },
      { ...rate, key: 'officialRatePct', label: 'SARS official interest rate', owner: 'trust' },
      {
        ...amount,
        key: 'donationsExemption',
        label: 'Donations tax exemption left per year',
        hint: 'Lower this if you make other donations.',
        owner: 'trust',
      },
    ],
  },
]

export const SETTINGS: Setting[] = SETTING_GROUPS.flatMap((group) => group.settings)

/** Saved settings whose default follows an official rate, so an update in the code can leave them behind. */
export const OFFICIAL_DEFAULTS = ['bondRatePct', 'officialRatePct', 'donationsExemption'] as const
export type OfficialDefault = (typeof OFFICIAL_DEFAULTS)[number]

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  depositPct: 10,
  bondRatePct: PRIME_RATE,
  termYears: 20,
  vacancyPct: 8,
  commissionPct: 10,
  placementPct: 7.3,
  placementFee: 0,
  insurance: 300,
  maintenancePct: 8,
  otherMonthly: 0,
  levyAllowancePct: 10,
  rentGrowthBadPct: 3,
  rentGrowthPct: 6,
  rentGrowthGoodPct: 10,
  costGrowthBadPct: 9,
  costGrowthPct: 7,
  costGrowthGoodPct: 5,
  valueGrowthBadPct: 2,
  valueGrowthPct: 5,
  valueGrowthGoodPct: 10,
  hurdlePct: 10,
  owner: 'trust',
  marginalRatePct: 36,
  personalLossesOffset: false,
  distributedPct: 100,
  trustUpfrontPct: 30,
  trustMonthlyPct: 30,
  rentCountsForTrust: false,
  loanRatePct: 0,
  officialRatePct: OFFICIAL_RATE,
  donationsExemption: DONATIONS_TAX.annualExemption,
  trustSetupCost: 0,
  trustAnnualCost: 8_000,
}

const officialDefaults: readonly AssumptionKey[] = OFFICIAL_DEFAULTS
export const isOfficialDefault = (key: AssumptionKey, value: unknown): boolean =>
  officialDefaults.includes(key) && value === DEFAULT_ASSUMPTIONS[key]

export const PROPERTY_LIMITS = {
  price: { unit: 'R', min: 10_000, max: 1_000_000_000 },
  rent: { unit: 'R', min: 0, max: 10_000_000 },
  levies: { unit: 'R', min: 0, max: 1_000_000 },
  rates: { unit: 'R', min: 0, max: 1_000_000 },
  /** Floor size. */
  size: { unit: 'm²', min: 5, max: 100_000 },
} satisfies Record<string, NumberLimits>

export const SCENARIO_LIMITS = {
  rateChangePct: { unit: 'points', min: -20, max: 20 },
  emptyMonths: { unit: 'months', min: 0, max: 12, whole: true },
  specialLevy: { unit: 'R', min: 0, max: 10_000_000 },
} satisfies Record<string, NumberLimits>

export const RULE_LIMITS = {
  availableCash: { unit: 'R', min: 0, max: 1_000_000_000 },
  maxUpfront: { unit: 'R', min: 0, max: 1_000_000_000 },
  maxMonthlyShortfall: { unit: 'R', min: 0, max: 10_000_000 },
  minIrrPct: { unit: '%', min: -50, max: 100 },
  minReserve: { unit: 'R', min: 0, max: 1_000_000_000 },
} satisfies Record<string, NumberLimits>

export const SCORES = [
  { key: 'demand', label: 'Rental demand' },
  { key: 'history', label: 'Sale price history' },
  { key: 'rentVsPrice', label: 'Rent compared with price' },
  { key: 'supply', label: 'Competing supply' },
  { key: 'building', label: 'Building finances' },
  { key: 'area', label: 'Area' },
] as const
export type ScoreKey = (typeof SCORES)[number]['key']

/** What the owner counts by hand on the listing sites. */
export const SUPPLY_LIMITS = {
  toLet: { unit: 'homes', min: 0, max: 10_000, whole: true },
  daysToLet: { unit: 'days', min: 0, max: 1_000, whole: true },
  forSale: { unit: 'homes', min: 0, max: 10_000, whole: true },
} satisfies Record<string, NumberLimits>
export type SupplyKey = keyof typeof SUPPLY_LIMITS
