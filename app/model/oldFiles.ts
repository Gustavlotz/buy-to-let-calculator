type Json = Record<string, unknown>

/** Defaults replaced on 2026-12-23. A value still equal to one of them moves to the new default. */
const REPLACED_DEFAULTS: Record<string, number> = {
  rentGrowthPct: 5,
  costGrowthPct: 6,
  valueGrowthPct: 5,
  distributedPct: 0,
  trustSetupCost: 10_000,
}
const OLD_REPAIRS = { maintenance: 500, repairAllowance: 300 }
const OLD_LEVY_ALLOWANCE = { levyAllowance: 200 }
const OLD_VALUE_GROWTH = { best: 7, bad: 0 }

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const objectIn = (source: Json, key: string): Json => {
  const value = source[key]
  return isObject(value) ? value : {}
}
const round = (value: number): number => Math.round(value * 100) / 100

const withVacancy = (settings: Json): Json =>
  typeof settings.occupancyPct === 'number'
    ? { vacancyPct: round(100 - settings.occupancyPct), ...settings }
    : { vacancyPct: settings.occupancyPct, ...settings }

/** Rand amounts that the owner entered, as a percentage of `base`. Null when nothing was entered. */
function asPercentage(
  oldDefaults: Record<string, number>,
  settings: Json,
  base: unknown,
): number | null {
  const defaults = Object.entries(oldDefaults)
  if (defaults.every(([key, value]) => (settings[key] ?? value) === value)) return null
  if (typeof base !== 'number' || base <= 0) return null
  const total = defaults.reduce((sum, [key, value]) => sum + Number(settings[key] ?? value), 0)
  return Math.min(100, round((total / base) * 100))
}

/** The percentages depend on the rent and levies, so an amount entered for all is kept on each property. */
function upgradeProperty(property: unknown, shared: Json): unknown {
  if (!isObject(property) || !isObject(property.overrides ?? {})) return property
  const overrides = objectIn(property, 'overrides')
  const settings = { ...shared, ...overrides }
  const maintenancePct = asPercentage(OLD_REPAIRS, settings, property.rent)
  const levyAllowancePct = asPercentage(OLD_LEVY_ALLOWANCE, settings, property.levies)
  const hasOldFee = shared.placementPct === undefined && overrides.placementFee !== undefined
  // Both fees used to apply. A property without the fixed one keeps the share.
  const keepsShare = overrides.placementFee === 0 && Boolean(shared.placementFee)
  return {
    ...property,
    overrides: {
      ...(keepsShare && { placementPct: shared.placementPct }),
      ...withVacancy(overrides),
      ...(maintenancePct !== null && { maintenancePct }),
      ...(levyAllowancePct !== null && { levyAllowancePct }),
      ...(hasOldFee && { placementPct: 0 }),
    },
  }
}

/**
 * Brings a file up to date from before running costs were percentages and growth had three
 * values. Values that are not valid are left for the reader to reject.
 */
export function upgradeOldFile(file: Json): Json {
  const shared = file.assumptions
  if (!isObject(shared) || shared.vacancyPct !== undefined) return file

  const kept = Object.entries(withVacancy(shared)).filter(
    ([key, value]) => REPLACED_DEFAULTS[key] !== value,
  )
  const stress = objectIn(objectIn(file, 'rules'), 'stress')
  const growthOf = (name: 'best' | 'bad'): number | undefined => {
    const { valueGrowthPct } = objectIn(stress, name)
    const isEntered =
      typeof valueGrowthPct === 'number' && valueGrowthPct !== OLD_VALUE_GROWTH[name]
    return isEntered ? valueGrowthPct : undefined
  }
  const growth = {
    valueGrowthBadPct: growthOf('bad'),
    valueGrowthGoodPct: growthOf('best'),
  }
  const entered = Object.entries(growth).flatMap(([key, value]) =>
    value === undefined ? [] : [key],
  )
  const confirmed: unknown[] = Array.isArray(file.confirmed) ? file.confirmed : []
  const sources = file.defaultSources
  return {
    ...file,
    assumptions: {
      ...Object.fromEntries(kept),
      ...growth,
    },
    confirmed: [
      ...confirmed.map((key) => (key === 'occupancyPct' ? 'vacancyPct' : key)),
      ...entered,
    ],
    defaultSources: isObject(sources) ? { vacancyPct: sources.occupancyPct, ...sources } : sources,
    properties: Array.isArray(file.properties)
      ? file.properties.map((property: unknown) => upgradeProperty(property, shared))
      : file.properties,
  }
}
