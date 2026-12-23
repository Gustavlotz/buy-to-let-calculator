import type { RuleLimits } from '../calc/rules'
import type { Assumptions, Deal, Scenario } from '../calc/types'
import {
  CHECK_COST_LIMITS,
  CHECK_KEYS,
  CHECK_STATUSES,
  emptyChecklist,
  type Checklist,
  type CheckStatus,
} from './checklist'
import type { ComparableSale } from './comparableSales'
import {
  DEFAULT_ASSUMPTIONS,
  PROPERTY_LIMITS,
  RULE_LIMITS,
  SCENARIO_LIMITS,
  SCORES,
  SETTINGS,
  SUPPLY_LIMITS,
  type AssumptionKey,
  type NumberLimits,
  type ScoreKey,
  type Setting,
  type SupplyKey,
} from './fields'

export const SCHEMA_VERSION = 1

/** A figure the owner looked up by hand. */
export interface HandCheck {
  value: number | null
  /** The day it was looked up, such as "2026-12-23", or '' without a value. */
  checkedOn: string
}

export interface Property {
  id: string
  name: string
  url: string
  area: string
  /** Google place ID, or '' when none is chosen. */
  placeId: string
  price: number | null
  rent: number | null
  levies: number | null
  rates: number | null
  /** Floor size in m². */
  size: number | null
  rentSource: string
  date: string
  notes: string
  /** What the owner checked with the schools. */
  schoolNotes: string
  /** What the owner knows about transport there. */
  transportNotes: string
  /** What the owner knows about jobs there. */
  jobNotes: string
  /** What the owner knows about safety there. */
  safetyNotes: string
  /** The responsible police station's name in the crime figures, or '' when none is chosen. */
  policeStation: string
  /** What the owner knows about the water supply there. */
  waterNotes: string
  /** What the owner knows about the municipality's services there. */
  municipalNotes: string
  /** What the owner knows about competing homes and new developments there. */
  supplyNotes: string
  supplyChecks: Record<SupplyKey, HandCheck>
  isNewBuild: boolean
  /** Rules out the body corporate checks, and levies are then not required. */
  noBodyCorporate: boolean
  overrides: Partial<Assumptions>
  scores: Record<ScoreKey, { score: number | null; note: string }>
  checklist: Checklist
  comparableSales: ComparableSale[]
  /** Uses the median of the sales as the market value, in the maximum offer only. */
  useSalesValue: boolean
}

export interface Rules {
  limits: RuleLimits
  stress: Record<'best' | 'bad', Scenario>
}

/** Each destination costs two searches for every property that is opened. */
export const MAX_DESTINATIONS = 5

/** Somewhere a tenant would travel to. Google's terms allow saving the ID, not Google's name. */
export interface Destination {
  placeId: string
  /** The owner's own name for it. */
  name: string
}

export interface CalculatorDocument {
  schemaVersion: typeof SCHEMA_VERSION
  assumptions: Assumptions
  /** Placeholder defaults that the owner has changed or accepted. */
  confirmed: AssumptionKey[]
  /** Where the owner found support for a placeholder's default value. */
  defaultSources: Partial<Record<AssumptionKey, string>>
  rules: Rules
  properties: Property[]
  /** Shared by all properties. */
  destinations: Destination[]
}

const newId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 10)

export const emptySale = (): ComparableSale => ({
  id: newId(),
  price: null,
  size: null,
  date: '',
  sameComplex: false,
  source: '',
})

export function emptyProperty(): Property {
  return {
    id: newId(),
    name: '',
    url: '',
    area: '',
    placeId: '',
    price: null,
    rent: null,
    levies: null,
    rates: null,
    size: null,
    rentSource: '',
    date: '',
    notes: '',
    schoolNotes: '',
    transportNotes: '',
    jobNotes: '',
    safetyNotes: '',
    policeStation: '',
    waterNotes: '',
    municipalNotes: '',
    supplyNotes: '',
    supplyChecks: {
      toLet: { value: null, checkedOn: '' },
      daysToLet: { value: null, checkedOn: '' },
      forSale: { value: null, checkedOn: '' },
    },
    isNewBuild: false,
    noBodyCorporate: false,
    overrides: {},
    scores: Object.fromEntries(
      SCORES.map(({ key }) => [key, { score: null, note: '' }]),
    ) as Property['scores'],
    checklist: emptyChecklist(),
    comparableSales: [],
    useSalesValue: false,
  }
}

export function copyProperty(property: Property): Property {
  const copy = JSON.parse(JSON.stringify(property)) as Property
  return { ...copy, id: newId(), name: `${property.name || 'Unnamed property'} (copy)` }
}

export const emptyDocument = (): CalculatorDocument => ({
  schemaVersion: SCHEMA_VERSION,
  assumptions: { ...DEFAULT_ASSUMPTIONS },
  confirmed: [],
  defaultSources: {},
  rules: {
    limits: {
      maxUpfront: null,
      maxMonthlyShortfall: null,
      minIrrPct: null,
      availableCash: null,
      minReserve: null,
      mustSurviveBad: true,
    },
    stress: {
      best: { rateChangePct: -1, emptyMonths: 0, specialLevy: 0, valueGrowthPct: 7 },
      bad: { rateChangePct: 3, emptyMonths: 3, specialLevy: 20_000, valueGrowthPct: 0 },
    },
  },
  properties: [],
  destinations: [],
})

/** Null until the price and rent are filled in. */
export function toDeal(property: Property): Deal | null {
  const { price, rent, levies, rates, isNewBuild } = property
  if (price === null || rent === null) return null
  return { price, rent, levies: levies ?? 0, rates: rates ?? 0, isNewBuild }
}

export function checkNumber(value: number, limits: NumberLimits): string | null {
  const { min, max, whole } = limits
  if (!Number.isFinite(value)) return 'Enter a number'
  if (whole && !Number.isInteger(value)) return 'Enter a whole number'
  if (value < min || value > max) {
    return `Enter ${min.toLocaleString('en-ZA')} to ${max.toLocaleString('en-ZA')}`
  }
  return null
}

type Json = Record<string, unknown>

function asObject(value: unknown, path: string): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`"${path}" is missing or is not an object`)
  }
  return value as Json
}
function readNumber<T extends number | null>(
  source: Json,
  key: string,
  limits: NumberLimits,
  fallback: T,
  path: string,
): number | T {
  const value = source[key]
  if (value === undefined || (value === null && fallback === null)) return fallback
  const problem = typeof value === 'number' ? checkNumber(value, limits) : 'Enter a number'
  if (problem) throw new Error(`"${path}.${key}" is not valid. ${problem}`)
  return value as number
}
const readText = (source: Json, key: string): string => {
  const value = source[key]
  return typeof value === 'string' ? value : ''
}
/** A day such as "2026-12-23", or '' for anything else. */
function readDay(source: Json, key: string): string {
  const day = readText(source, key)
  const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(day) : Number.NaN
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(day) ? day : ''
}
function readFlag(source: Json, key: string, fallback: boolean, path: string): boolean {
  const value = source[key] ?? fallback
  if (typeof value !== 'boolean') throw new Error(`"${path}.${key}" must be true or false`)
  return value
}

/** The settings present in `source`; unknown keys are dropped. */
function readSettings(source: Json, path: string): Partial<Assumptions> {
  const result: Record<string, unknown> = {}
  const isValid = (setting: Setting, value: unknown): boolean =>
    setting.kind === 'number'
      ? typeof value === 'number' && checkNumber(value, setting) === null
      : setting.options.some((option) => option.value === value)
  for (const setting of SETTINGS) {
    const value = source[setting.key]
    if (value === undefined) continue
    if (!isValid(setting, value)) throw new Error(`"${path}.${setting.key}" is not valid`)
    result[setting.key] = value
  }
  return result
}

/** Files from before the fee was a share of rent keep the placement fee that the owner entered. */
const keepOldPlacementFee = (
  settings: Partial<Assumptions>,
  isEntered: boolean,
): Partial<Assumptions> => (isEntered ? { ...settings, placementPct: 0 } : settings)

function readDefaultSources(value: unknown): CalculatorDocument['defaultSources'] {
  const source = asObject(value ?? {}, 'defaultSources')
  const result: CalculatorDocument['defaultSources'] = {}
  for (const { key } of SETTINGS) {
    const text = readText(source, key)
    if (text) result[key] = text
  }
  return result
}

function readScenario(value: unknown, fallback: Scenario, path: string): Scenario {
  if (value === undefined) return fallback
  const source = asObject(value, path)
  const { rateChangePct, emptyMonths, specialLevy, valueGrowthPct } = SCENARIO_LIMITS
  return {
    rateChangePct: readNumber(source, 'rateChangePct', rateChangePct, fallback.rateChangePct, path),
    emptyMonths: readNumber(source, 'emptyMonths', emptyMonths, fallback.emptyMonths, path),
    specialLevy: readNumber(source, 'specialLevy', specialLevy, fallback.specialLevy, path),
    valueGrowthPct: readNumber<null>(source, 'valueGrowthPct', valueGrowthPct, null, path),
  }
}

function readSupplyChecks(value: unknown, path: string): Property['supplyChecks'] {
  const source = asObject(value ?? {}, path)
  const read = (key: SupplyKey): HandCheck => {
    const check = asObject(source[key] ?? {}, `${path}.${key}`)
    return {
      value: readNumber<null>(check, 'value', SUPPLY_LIMITS[key], null, `${path}.${key}`),
      checkedOn: readDay(check, 'checkedOn'),
    }
  }
  return { toLet: read('toLet'), daysToLet: read('daysToLet'), forSale: read('forSale') }
}

function readStatus(source: Json, path: string): CheckStatus {
  const value = source.status ?? 'unchecked'
  const status = (Object.keys(CHECK_STATUSES) as CheckStatus[]).find((key) => key === value)
  if (!status) throw new Error(`"${path}.status" is not valid`)
  return status
}

/** Checks that the file does not have start as not checked. */
function readChecklist(value: unknown, path: string): Checklist {
  const source = asObject(value ?? {}, path)
  const checklist = emptyChecklist()
  for (const key of CHECK_KEYS) {
    const checkPath = `${path}.${key}`
    const check = asObject(source[key] ?? {}, checkPath)
    checklist[key] = {
      status: readStatus(check, checkPath),
      note: readText(check, 'note'),
      source: readText(check, 'source'),
      checkedOn: readDay(check, 'checkedOn'),
      cost: readNumber<null>(check, 'cost', CHECK_COST_LIMITS, null, checkPath),
    }
  }
  return checklist
}

/** Files saved before there were comparable sales have none. */
function readSales(value: unknown, path: string): ComparableSale[] {
  const list = value ?? []
  if (!Array.isArray(list)) throw new Error(`"${path}" must be a list`)
  const usedIds = new Set<string>()
  return list.map((item: unknown, index) => {
    const salePath = `${path}[${index}]`
    const source = asObject(item, salePath)
    const savedId = readText(source, 'id')
    const id = savedId && !usedIds.has(savedId) ? savedId : newId()
    usedIds.add(id)
    return {
      id,
      price: readNumber<null>(source, 'price', PROPERTY_LIMITS.price, null, salePath),
      size: readNumber<null>(source, 'size', PROPERTY_LIMITS.size, null, salePath),
      date: readDay(source, 'date'),
      sameComplex: readFlag(source, 'sameComplex', false, salePath),
      source: readText(source, 'source'),
    }
  })
}

function readProperty(value: unknown, path: string): Property {
  const source = asObject(value, path)
  const property = emptyProperty()
  const scores = asObject(source.scores ?? {}, `${path}.scores`)
  for (const { key } of SCORES) {
    const score = asObject(scores[key] ?? {}, `${path}.scores.${key}`)
    property.scores[key] = {
      score: readNumber<null>(
        score,
        'score',
        { unit: 'points', min: 1, max: 5, whole: true },
        null,
        `${path}.scores.${key}`,
      ),
      note: readText(score, 'note'),
    }
  }
  const money = (key: keyof typeof PROPERTY_LIMITS) =>
    readNumber<null>(source, key, PROPERTY_LIMITS[key], null, path)
  return {
    ...property,
    id: readText(source, 'id') || property.id,
    name: readText(source, 'name'),
    url: readText(source, 'url'),
    area: readText(source, 'area'),
    placeId: readText(source, 'placeId'),
    price: money('price'),
    rent: money('rent'),
    levies: money('levies'),
    rates: money('rates'),
    size: money('size'),
    rentSource: readText(source, 'rentSource'),
    date: readText(source, 'date'),
    notes: readText(source, 'notes'),
    schoolNotes: readText(source, 'schoolNotes'),
    transportNotes: readText(source, 'transportNotes'),
    jobNotes: readText(source, 'jobNotes'),
    safetyNotes: readText(source, 'safetyNotes'),
    policeStation: readText(source, 'policeStation'),
    waterNotes: readText(source, 'waterNotes'),
    municipalNotes: readText(source, 'municipalNotes'),
    supplyNotes: readText(source, 'supplyNotes'),
    supplyChecks: readSupplyChecks(source.supplyChecks, `${path}.supplyChecks`),
    checklist: readChecklist(source.checklist, `${path}.checklist`),
    comparableSales: readSales(source.comparableSales, `${path}.comparableSales`),
    useSalesValue: readFlag(source, 'useSalesValue', false, path),
    isNewBuild: readFlag(source, 'isNewBuild', false, path),
    noBodyCorporate: readFlag(source, 'noBodyCorporate', false, path),
    overrides: readSettings(
      asObject(source.overrides ?? {}, `${path}.overrides`),
      `${path}.overrides`,
    ),
  }
}

/** Files saved before there were destinations have none. */
function readDestinations(value: unknown = []): Destination[] {
  if (!Array.isArray(value)) throw new Error('"destinations" must be a list')
  const byPlace = new Map<string, Destination>()
  value.forEach((item: unknown, index) => {
    const source = asObject(item, `destinations[${index}]`)
    const placeId = readText(source, 'placeId')
    if (placeId) byPlace.set(placeId, { placeId, name: readText(source, 'name') || 'Unnamed' })
  })
  return [...byPlace.values()].slice(0, MAX_DESTINATIONS)
}

/** Checks saved or imported data. Throws an Error that says what is wrong. */
export function parseDocument(text: string): CalculatorDocument {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error('It is not a JSON file')
  }
  const source = asObject(json, 'file')
  if (source.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`Its schemaVersion must be ${SCHEMA_VERSION}`)
  }
  const defaults = emptyDocument()
  const rules = asObject(source.rules, 'rules')
  const limits = asObject(rules.limits ?? {}, 'rules.limits')
  const stress = asObject(rules.stress ?? {}, 'rules.stress')
  const limit = (key: keyof typeof RULE_LIMITS) =>
    readNumber<null>(limits, key, RULE_LIMITS[key], null, 'rules.limits')
  if (!Array.isArray(source.properties)) throw new Error('"properties" must be a list')

  const usedIds = new Set<string>()
  const properties = source.properties.map((value: unknown, index) => {
    const property = readProperty(value, `properties[${index}]`)
    if (usedIds.has(property.id)) property.id = newId()
    usedIds.add(property.id)
    return property
  })
  const confirmed: unknown[] = Array.isArray(source.confirmed) ? source.confirmed : []
  let assumptions = readSettings(asObject(source.assumptions, 'assumptions'), 'assumptions')
  if (assumptions.placementPct === undefined) {
    assumptions = keepOldPlacementFee(assumptions, Boolean(assumptions.placementFee))
    for (const property of properties) {
      const { overrides } = property
      property.overrides = keepOldPlacementFee(overrides, overrides.placementFee !== undefined)
    }
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    assumptions: {
      ...defaults.assumptions,
      ...assumptions,
    },
    confirmed: SETTINGS.map((setting) => setting.key).filter((key) => confirmed.includes(key)),
    defaultSources: readDefaultSources(source.defaultSources),
    rules: {
      limits: {
        maxUpfront: limit('maxUpfront'),
        maxMonthlyShortfall: limit('maxMonthlyShortfall'),
        minIrrPct: limit('minIrrPct'),
        availableCash: limit('availableCash'),
        minReserve: limit('minReserve'),
        mustSurviveBad: readFlag(limits, 'mustSurviveBad', true, 'rules.limits'),
      },
      stress: {
        best: readScenario(stress.best, defaults.rules.stress.best, 'rules.stress.best'),
        bad: readScenario(stress.bad, defaults.rules.stress.bad, 'rules.stress.bad'),
      },
    },
    properties,
    destinations: readDestinations(source.destinations),
  }
}
