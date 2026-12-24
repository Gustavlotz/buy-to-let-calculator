import { computed, ref, watch } from 'vue'
import { analyse, type Analysis } from '../calc/analyse'
import type { Assumptions } from '../calc/types'
import { errorText } from '../format'
import {
  checklistInUse,
  reviewChecklist,
  type Check,
  type CheckKey,
  type Review,
} from './checklist'
import { offerMarketValue, summariseSales, type ComparableSale } from './comparableSales'
import {
  copyProperty,
  emptyDocument,
  emptyProperty,
  emptySale,
  parseDocument,
  toDeal,
  type CalculatorDocument,
  type Destination,
  type Property,
} from './document'
import {
  AVERAGE_FEES,
  DEFAULT_ASSUMPTIONS,
  OFFICIAL_DEFAULTS,
  isOfficialDefault,
  SETTINGS,
  type AssumptionKey,
  type OfficialDefault,
  type ScoreKey,
} from './fields'
import { missingFigures, missingLimits } from './missing'

const STORAGE_KEY = 'rental-property-calculator'

/** Problem to show the user, if any. */
export const notice = ref<string | null>(null)

/** Off when saving would overwrite stored data that could not be read or backed up. */
let canSave = true

function load(): CalculatorDocument {
  let stored: string | null
  try {
    stored = localStorage.getItem(STORAGE_KEY)
  } catch (error) {
    canSave = false
    notice.value = `This browser blocks storage, so nothing is saved. Export your data to keep it. (${errorText(error)})`
    return emptyDocument()
  }
  if (stored === null) return emptyDocument()
  try {
    return parseDocument(stored)
  } catch (error) {
    const backupKey = `${STORAGE_KEY}-backup-${Date.now()}`
    try {
      localStorage.setItem(backupKey, stored)
      notice.value = `Your saved data could not be read, so this is a fresh start. ${errorText(error)}. The old data is kept in this browser's storage as "${backupKey}".`
    } catch {
      canSave = false
      notice.value = `Your saved data could not be read or backed up. ${errorText(error)}. Changes are not being saved, to keep the old data intact.`
    }
    return emptyDocument()
  }
}

export const doc = ref<CalculatorDocument>(load())

watch(
  doc,
  (value) => {
    if (!canSave) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    } catch (error) {
      notice.value = `Your latest change could not be saved. Export your data to keep it. (${errorText(error)})`
    }
  },
  { deep: true },
)

// Keep other open tabs in step, so an old tab cannot overwrite newer data.
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY || event.newValue === null) return
  try {
    doc.value = parseDocument(event.newValue)
  } catch (error) {
    notice.value = `Another tab saved data that could not be read. ${errorText(error)}`
  }
})

export function exportDocument(): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(doc.value, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = `rental-properties-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => {
    URL.revokeObjectURL(url)
  }, 1_000)
}

export async function importDocument(file: File): Promise<boolean> {
  let imported: CalculatorDocument
  try {
    imported = parseDocument(await file.text())
  } catch (error) {
    notice.value = `"${file.name}" was not imported. ${errorText(error)}.`
    return false
  }
  const count = imported.properties.length
  const replaced = doc.value.properties.length
  const question = `Replace everything here (${replaced} saved) with "${file.name}" (${count} in the file)?`
  if (!window.confirm(question)) return false
  doc.value = imported
  canSave = true
  notice.value = null
  return true
}

export function addProperty(property = emptyProperty()): string {
  doc.value.properties.push(property)
  return property.id
}
export function duplicateProperty(property: Property): string {
  const copy = copyProperty(property)
  const { properties } = doc.value
  properties.splice(properties.findIndex((p) => p.id === property.id) + 1, 0, copy)
  return copy.id
}
export function deleteProperty(property: Property): boolean {
  if (!window.confirm(`Delete "${property.name || 'Unnamed property'}"?`)) return false
  doc.value.properties = doc.value.properties.filter((p) => p.id !== property.id)
  return true
}

/** Adding a place again renames it. */
export function addDestination(destination: Destination): void {
  const { destinations } = doc.value
  const known = destinations.find(({ placeId }) => placeId === destination.placeId)
  if (known) known.name = destination.name
  else destinations.push(destination)
}
export function removeDestination(placeId: string): void {
  doc.value.destinations = doc.value.destinations.filter((item) => item.placeId !== placeId)
}

export function confirmSetting(key: AssumptionKey): void {
  if (!doc.value.confirmed.includes(key)) doc.value.confirmed.push(key)
}
/** Only one kind of placement fee applies, so entering one sets the other to 0. */
function changesFor(key: AssumptionKey, value: unknown): Partial<Assumptions> {
  const changes: Partial<Assumptions> = { [key]: value }
  if (key === 'placementPct' && value) changes.placementFee = 0
  if (key === 'placementFee' && value) changes.placementPct = 0
  return changes
}
export function setAssumption(key: AssumptionKey, value: unknown): void {
  Object.assign(doc.value.assumptions, changesFor(key, value))
  // Choosing today's official rate is not a figure of the owner's own, so it can become outdated.
  if (isOfficialDefault(key, value)) {
    doc.value.confirmed = doc.value.confirmed.filter((name) => name !== key)
  } else confirmSetting(key)
}
/** An undefined value goes back to the shared assumption. */
export function setOverride(property: Property, key: AssumptionKey, value: unknown): void {
  if (value !== undefined) {
    Object.assign(property.overrides, changesFor(key, value))
    return
  }
  const removed = Object.keys(changesFor(key, 1))
  property.overrides = Object.fromEntries(
    Object.entries(property.overrides).filter(([name]) => !removed.includes(name)),
  )
}
export function updateProperty(
  property: Property,
  changes: Partial<Omit<Property, 'id' | 'overrides' | 'scores' | 'checklist'>>,
): void {
  Object.assign(property, changes)
}
export function updateScore(
  property: Property,
  key: ScoreKey,
  changes: Partial<Property['scores'][ScoreKey]>,
): void {
  Object.assign(property.scores[key], changes)
}

export function updateCheck(property: Property, key: CheckKey, changes: Partial<Check>): void {
  Object.assign(property.checklist[key], changes)
}

export function addSale(property: Property): void {
  property.comparableSales.push(emptySale())
}
export function updateSale(sale: ComparableSale, changes: Partial<ComparableSale>): void {
  Object.assign(sale, changes)
}
export function removeSale(property: Property, id: string): void {
  property.comparableSales = property.comparableSales.filter((sale) => sale.id !== id)
}

/** The placeholder settings that apply to one property, or to the shared set. */
function placeholderKeys(property?: Property): AssumptionKey[] {
  const { owner } = property ? assumptionsFor(property) : doc.value.assumptions
  return SETTINGS.filter(
    (setting) => setting.placeholder && (!setting.owner || setting.owner === owner),
  ).map(({ key }) => key)
}

/** Placeholder defaults not yet changed or accepted, for one property or for the shared set. */
export const unconfirmedSettings = (property?: Property): AssumptionKey[] =>
  placeholderKeys(property).filter(
    (key) => !doc.value.confirmed.includes(key) && property?.overrides[key] === undefined,
  )

/** Placeholders accepted at their default value, which is not the same as having a source. */
export function acceptedDefaults(property?: Property): AssumptionKey[] {
  const unconfirmed = unconfirmedSettings(property)
  const values = property ? assumptionsFor(property) : doc.value.assumptions
  return placeholderKeys(property).filter(
    (key) => !unconfirmed.includes(key) && values[key] === DEFAULT_ASSUMPTIONS[key],
  )
}
export const acceptedWithoutSource = (property?: Property): AssumptionKey[] =>
  acceptedDefaults(property).filter((key) => !doc.value.defaultSources[key]?.trim())

export function setDefaultSource(key: AssumptionKey, source: string): void {
  doc.value.defaultSources[key] = source
}

/** True while any figure of the bad case is still the default, whether or not a rule uses it. */
function usesDefaultBadCase(): boolean {
  const { stress } = doc.value.rules
  const defaults = Object.entries(emptyDocument().rules.stress.bad)
  const current = new Map(Object.entries(stress.bad))
  return defaults.some(([key, value]) => current.get(key) === value)
}

/** The agent fees that are still the shared default. */
const averageFees = ({ overrides }: Property): string[] =>
  AVERAGE_FEES.filter(
    ({ key }) =>
      overrides[key] === undefined && doc.value.assumptions[key] === DEFAULT_ASSUMPTIONS[key],
  ).map(({ name }) => name)

/**
 * Saved rates left behind by an update of the official ones, for one property or the shared set.
 * A bond rate or exemption of the owner's own is not outdated, but SARS sets only one official rate.
 */
export function outdatedRates(property?: Property): OfficialDefault[] {
  const values = property ? assumptionsFor(property) : doc.value.assumptions
  const users = property
    ? [values]
    : [values, ...doc.value.properties.map((item) => assumptionsFor(item))]
  const hasTrust = users.some(({ owner }) => owner === 'trust')
  const isOwn = (key: OfficialDefault) =>
    key !== 'officialRatePct' &&
    (doc.value.confirmed.includes(key) || property?.overrides[key] !== undefined)
  return OFFICIAL_DEFAULTS.filter(
    (key) =>
      (key === 'bondRatePct' || hasTrust) &&
      values[key] !== DEFAULT_ASSUMPTIONS[key] &&
      !isOwn(key),
  )
}

/** Which figures behind a property's results have no source. The sundries never have one. */
export function describeUnsourced(property: Property): string {
  const count = (keys: AssumptionKey[]) =>
    `${keys.length} default ${keys.length === 1 ? 'assumption' : 'assumptions'}`
  const waiting = unconfirmedSettings(property)
  const accepted = acceptedWithoutSource(property)
  const parts: string[] = []
  if (waiting.length > 0) parts.push(`${count(waiting)}: unsourced placeholder.`)
  if (accepted.length > 0) parts.push(`${count(accepted)}: accepted, no source.`)
  if (usesDefaultBadCase()) parts.push('The bad case uses unsourced default figures.')
  const fees = averageFees(property)
  if (fees.length > 0) parts.push(`PayProp average, not a quote: ${fees.join(' and ')}.`)
  const { withoutSource } = summariseSales(property)
  if (withoutSource > 0 && offerMarketValue(property) !== undefined) {
    const sales = withoutSource === 1 ? 'sale' : 'sales'
    parts.push(`The maximum offer uses ${withoutSource} ${sales} without a source.`)
  }
  return [...parts, 'Attorney sundries are an estimate.'].join(' ')
}

export const assumptionsFor = (property: Property): Assumptions => ({
  ...doc.value.assumptions,
  ...property.overrides,
})

export function analyseProperty(
  property: Property,
  changes: { rent?: number; assumptions?: Partial<Assumptions> } = {},
): Analysis | null {
  const deal = toDeal(property)
  if (!deal) return null
  const { limits, stress } = doc.value.rules
  const analysis = analyse(
    { ...deal, rent: changes.rent ?? deal.rent },
    { ...assumptionsFor(property), ...changes.assumptions },
    stress,
    limits,
    offerMarketValue(property),
  )
  // Blank costs count as R0, so filling them in can undo a pass but not a failure.
  const isUncertain = analysis.verdict !== 'fail' && missingFigures(property).length > 0
  return isUncertain ? { ...analysis, verdict: 'incomplete' } : analysis
}

/** The overall verdict, from the checklist, the figures and the calculator rules. */
export const reviewProperty = (property: Property, analysis = analyseProperty(property)): Review =>
  reviewChecklist(
    checklistInUse(property),
    [...missingFigures(property), ...missingLimits(doc.value.rules.limits)],
    analysis?.verdict,
  )

export interface PropertyResult {
  property: Property
  analysis: Analysis | null
  review: Review
}
export const results = computed<PropertyResult[]>(() =>
  doc.value.properties.map((property) => {
    const analysis = analyseProperty(property)
    return { property, analysis, review: reviewProperty(property, analysis) }
  }),
)
