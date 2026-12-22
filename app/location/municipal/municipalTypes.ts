/** National Treasury's codes for what the auditor concluded about a year's accounts. */
export const OPINIONS = {
  unqualified: { label: 'clean', meaning: 'The accounts are reliable and there were no findings.' },
  unqualified_emphasis_of_matter: {
    label: 'unqualified',
    meaning: 'The accounts are reliable, but the auditor raised other matters.',
  },
  qualified: { label: 'qualified', meaning: 'Parts of the accounts are not reliable.' },
  adverse: { label: 'adverse', meaning: 'The accounts as a whole are not reliable.' },
  disclaimer: {
    label: 'disclaimer',
    meaning: 'There was too little evidence for the auditor to give an opinion.',
  },
  outstanding: { label: 'outstanding', meaning: 'The audit was not finished.' },
} as const
export type Opinion = keyof typeof OPINIONS

export interface MunicipalFigures {
  name: string
  /** Newest first. Each year ends in June, so 2025 is 2024/25. */
  audits: { year: number; opinion: Opinion }[]
  /** Electricity billed to customers as a percentage of what was spent buying it. */
  electricityPct?: number
  /** Unauthorised, irregular, fruitless and wasteful spending, in rand. */
  badSpending?: number
  /** The same as a percentage of all spending. */
  badSpendingPct?: number
}

/** The file that `scripts/update-municipal.ts` saves. */
export interface MunicipalList {
  version: number
  checkedOn: string
  /** The day the Treasury last updated the data. Its terms of use ask for this date. */
  updatedOn: string
  /** The financial year of the money figures. */
  year: number
  /** The middle figure of all municipalities that have one. */
  typical: { electricityPct: number; badSpendingPct: number }
  /** By the Demarcation Board's code. */
  municipalities: Partial<Record<string, MunicipalFigures>>
}
