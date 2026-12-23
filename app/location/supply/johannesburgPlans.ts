import { formatInput } from '../../format'
import { queryArcGis, within, type Place } from '../shared'
import { toDay, yearsAgo } from './developmentDates'
import type { Development } from './developmentTypes'

/** Building plan applications, with a row for every status of each. Checked 2026-12-23. */
export const JOHANNESBURG_PLANS =
  'https://ags.joburg.org.za/server/rest/services/TAS_BAS/MapServer/1'
const NAME = "Johannesburg's building plans"
/** Tells blocks and complexes from most single houses, because the number of homes is not given. */
export const MIN_PLAN_M2 = 1000
const RECEIVED_YEARS = 5
export const PLAN_YEARS = 3

/** From first to last, for statuses with the same date. Any other status ends the plan. */
const STAGES = new Map([
  ['Submitted', 'plans submitted'],
  ['Not approved', 'plans not approved yet, last decision'],
  ['Approved (Building plans are approved)', 'plans approved'],
])
const ORDER = [...STAGES.keys()]

interface PlanStatus {
  APPLICATION_REFERENCE: string
  STAND_NO: string | null
  TOWNSHIP_NAME: string | null
  BUILDING_AREA: number
  APPLICATION_STATUS: string
  STATUS_DATE: number
}

const latest = (field: string) =>
  JSON.stringify([
    { statisticType: 'max', onStatisticField: field, outStatisticFieldName: 'STATUS_DATE' },
  ])

function isLater(a: PlanStatus, b: PlanStatus): boolean {
  if (a.STATUS_DATE !== b.STATUS_DATE) return a.STATUS_DATE > b.STATUS_DATE
  return ORDER.indexOf(a.APPLICATION_STATUS) > ORDER.indexOf(b.APPLICATION_STATUS)
}

function findOpenPlans(rows: PlanStatus[]): PlanStatus[] {
  const newest = new Map<string, PlanStatus>()
  const ended = new Set<string>()
  for (const row of rows) {
    const id = row.APPLICATION_REFERENCE
    if (!STAGES.has(row.APPLICATION_STATUS)) ended.add(id)
    const found = newest.get(id)
    if (!found || isLater(row, found)) newest.set(id, row)
  }
  return [...newest.values()].filter(
    (row) =>
      !ended.has(row.APPLICATION_REFERENCE) && toDay(row.STATUS_DATE) >= yearsAgo(PLAN_YEARS),
  )
}

/** Land without a stand number yet has a code instead, such as RE/T0IQ0679156. */
function nameStand(township: string, stand: string | null): string {
  return stand && !/T0[A-Z]{2}\d/.test(stand) ? `${township} stand ${stand}` : township
}

export interface JohannesburgPlan extends Development {
  township: string
}

/** Each phase of a complex can have its own plan, so plans on the same stand are added up. */
function groupByStand(plans: PlanStatus[]): JohannesburgPlan[] {
  const byStand = Map.groupBy(plans, (plan) => `${plan.TOWNSHIP_NAME} ${plan.STAND_NO}`)
  return [...byStand]
    .map(([id, group]) => ({
      id,
      group,
      area: group.reduce((sum, plan) => sum + plan.BUILDING_AREA, 0),
      newest: group.reduce((found, plan) => (isLater(plan, found) ? plan : found)),
    }))
    .toSorted((a, b) => b.area - a.area)
    .map(({ id, group, area, newest }) => {
      const township = newest.TOWNSHIP_NAME ?? 'Unnamed township'
      const plansText = group.length > 1 ? ` in ${group.length} plans` : ''
      return {
        id,
        township,
        name: nameStand(township, newest.STAND_NO),
        detail: `${formatInput(Math.round(area))} m² of building${plansText}`,
        homes: null,
        flats: 0,
        stage: STAGES.get(newest.APPLICATION_STATUS) ?? '',
        date: toDay(newest.STATUS_DATE),
        expected: null,
      }
    })
}

export async function findJohannesburgPlans(
  place: Place,
  km: number,
  signal?: AbortSignal,
): Promise<JohannesburgPlan[]> {
  const rows = await queryArcGis<PlanStatus>(
    JOHANNESBURG_PLANS,
    NAME,
    {
      ...within(place, km),
      // These two zones are for single houses and farms.
      where: [
        "PLAN_TYPE = 'New Building'",
        "BUILDING_CATEGORY = 'RESIDENTIAL'",
        `BUILDING_AREA >= ${MIN_PLAN_M2}`,
        `DATE_RECEIVED >= DATE '${yearsAgo(RECEIVED_YEARS)}'`,
        "(USE_ZONE IS NULL OR USE_ZONE NOT IN ('ZRES01','ZAGR01'))",
      ].join(' AND '),
      // The City repeats each status up to hundreds of times.
      groupByFieldsForStatistics:
        'APPLICATION_REFERENCE,STAND_NO,TOWNSHIP_NAME,BUILDING_AREA,APPLICATION_STATUS',
      outStatistics: latest('APPLICATION_STATUS_DATE'),
      orderByFields: 'APPLICATION_REFERENCE',
    },
    signal,
  )
  return groupByStand(findOpenPlans(rows))
}

/** The date of the newest status in the whole city. The City does not say when it updates. */
export async function findNewestPlanDay(signal?: AbortSignal): Promise<string | null> {
  const [newest] = await queryArcGis<{ STATUS_DATE: number | null }>(
    JOHANNESBURG_PLANS,
    NAME,
    { where: "PLAN_TYPE = 'New Building'", outStatistics: latest('APPLICATION_STATUS_DATE') },
    signal,
  ).catch((error: unknown) => {
    if (signal?.aborted) throw error
    return []
  })
  return newest?.STATUS_DATE ? toDay(newest.STATUS_DATE) : null
}
