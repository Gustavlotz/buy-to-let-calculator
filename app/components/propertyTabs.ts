export const PROPERTY_TABS = [
  { key: 'property', label: 'Property' },
  { key: 'results', label: 'Results' },
  { key: 'years', label: 'Year by year' },
  { key: 'stress', label: 'Stress test' },
  { key: 'loan', label: 'Loan' },
  { key: 'checks', label: 'Due diligence' },
  { key: 'sales', label: 'Comparable sales' },
  { key: 'schools', label: 'Schools' },
  { key: 'transport', label: 'Transport' },
  { key: 'travel', label: 'Travel times' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'safety', label: 'Safety' },
  { key: 'water', label: 'Water' },
  { key: 'municipal', label: 'Municipal services' },
  { key: 'supply', label: 'Supply' },
  { key: 'scores', label: 'Location scores' },
  { key: 'overrides', label: 'Overrides' },
] as const

export type PropertyTab = (typeof PROPERTY_TABS)[number]['key']
