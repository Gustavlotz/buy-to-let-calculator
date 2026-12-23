import { isNearPolygon, queryArcGis } from '../shared'
import { findSuburb, loadWaterList } from '../water'
import type { Development, DevelopmentSource } from './developmentTypes'

/** The City's building plan approvals since July 2014, without coordinates. Checked 2026-12-23. */
const PLANS =
  'https://services6.arcgis.com/nyYfO9SxHU2ChQd9/arcgis/rest/services/Building_Plan_Approvals_2014_to_2025/FeatureServer/0'
const NAME = "Cape Town's building plans"
const NEARBY_KM = 1
/** Older plans may have been dropped, or finished without being recorded. */
const PLANNED_YEARS = 2
const BUILDING_YEARS = 3
/** Work can start long after the approval. */
const APPROVED_YEARS = 5
/** Some plans give the whole estate's homes for one block, such as 1 008 homes in 800 m². */
const MIN_HOME_M2 = 10

interface Plan {
  Case_Title: string | null
  Suburb: string
  Secondary_Category__: string | null
  Building_Work_Descri: string | null
  Type_of_Work_Description: string | null
  Number_of_Units: number
  /** In square metres. 0 when it was not filled in. */
  Area_of_New_Work: number | null
  Approval_Date: number
  /** Text, as month/day/year with or without a time. */
  Commencement_Date: string | null
  /** Free text that says whether it is subsidised housing. */
  RDP___LCH_Indicator: string | null
}

const yearsAgo = (years: number): string => {
  const date = new Date()
  date.setFullYear(date.getFullYear() - years)
  return date.toISOString().slice(0, 10)
}
/** The dates are midnight in South Africa, which is the day before in UTC. */
const toDay = (time: number): string =>
  new Date(time + 2 * 60 * 60 * 1000).toISOString().slice(0, 10)

function readStart(text: string): string {
  const [, month = '', day = '', year = ''] = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text) ?? []
  return year && `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

const isFlats = (plan: Plan): boolean =>
  plan.Secondary_Category__ === 'Block of Flats' || plan.Building_Work_Descri === 'Flats'
const isSubsidised = (plan: Plan): boolean =>
  /^(?:yes|rdp|1)$/i.test(plan.RDP___LCH_Indicator?.trim() ?? '')

function countHomes(plan: Plan): number | null {
  const area = plan.Area_of_New_Work
  return area && area / plan.Number_of_Units < MIN_HOME_M2 ? null : plan.Number_of_Units
}

/** Each block of a development can have its own plan, so plans on the same erf are added up. */
function groupByErf(plans: { plan: Plan; date: string }[]): Development[] {
  const byErf = new Map<string, Development>()
  for (const { plan, date } of plans) {
    const erf = (plan.Case_Title ?? 'Unnamed erf').replace(/\b0+(?=\d)/, '')
    const id = `${erf}, ${plan.Suburb}`
    const homes = countHomes(plan)
    const found = byErf.get(id) ?? {
      id,
      name: id,
      detail: plan.Type_of_Work_Description?.trim() ?? '',
      homes: null,
      flats: 0,
      date,
    }
    byErf.set(id, {
      ...found,
      homes: homes === null ? found.homes : (found.homes ?? 0) + homes,
      flats: found.flats + (isFlats(plan) ? (homes ?? 0) : 0),
      date: found.date && found.date > date ? found.date : date,
    })
  }
  return [...byErf.values()].toSorted((a, b) => (b.homes ?? 0) - (a.homes ?? 0))
}

async function fetchUpdatedOn(signal?: AbortSignal): Promise<string | null> {
  try {
    const response = await fetch(`${PLANS}?f=json`, { signal })
    const { editingInfo } = (await response.json()) as {
      editingInfo?: { dataLastEditDate?: number }
    }
    return editingInfo?.dataLastEditDate ? toDay(editingInfo.dataLastEditDate) : null
  } catch {
    return null
  }
}

export const findCapeTownPlans: DevelopmentSource = async (place, signal) => {
  const list = await loadWaterList()
  const own = findSuburb(list, place)?.name
  const suburbs = list.suburbs
    .filter(({ polygons }) => polygons.some((area) => isNearPolygon(area, place, NEARBY_KM)))
    .map(({ name }) => name)
  if (!suburbs.length) throw new Error("This location is not in the City's list of suburbs")

  const names = suburbs.map((name) => `'${name.replaceAll("'", "''")}'`).join(',')
  const query = {
    where: [
      "Primary_Category__ = 'Residential'",
      'Number_of_Units > 0',
      'Completion_Date IS NULL',
      'OCC_Issued_Date IS NULL',
      `Approval_Date >= DATE '${yearsAgo(APPROVED_YEARS)}'`,
      `Suburb IN (${names})`,
    ].join(' AND '),
    outFields:
      'Case_Title,Suburb,Secondary_Category__,Building_Work_Descri,Type_of_Work_Description,Number_of_Units,Area_of_New_Work,Approval_Date,Commencement_Date,RDP___LCH_Indicator',
    orderByFields: 'ObjectId',
  }
  const [rows, updatedOn] = await Promise.all([
    queryArcGis<Plan>(PLANS, NAME, query, signal),
    fetchUpdatedOn(signal),
  ])
  const plans = rows.filter((plan) => !isSubsidised(plan))
  const planned = plans
    .filter((plan) => !plan.Commencement_Date)
    .map((plan) => ({ plan, date: toDay(plan.Approval_Date) }))
    .filter(({ date }) => date >= yearsAgo(PLANNED_YEARS))
  const building = plans
    .map((plan) => ({ plan, date: readStart(plan.Commencement_Date ?? '') }))
    .filter(({ date }) => date >= yearsAgo(BUILDING_YEARS))

  const others = suburbs.length - (own ? 1 : 0)
  const nearby = `${others} ${others === 1 ? 'suburb' : 'suburbs'} within ${NEARBY_KM} km`
  return {
    area: [own, others && nearby].filter(Boolean).join(' and '),
    planned: groupByErf(planned),
    building: groupByErf(building),
    updatedOn,
    caveat: `Planned means approved in the last ${PLANNED_YEARS} years with no recorded start. Being built means started in the last ${BUILDING_YEARS} years with no recorded completion, and approved in the last ${APPROVED_YEARS}. The City does not record every start or completion, so some of these may be further along. It files a few plans under another suburb name or none, and those are missing here. Subsidised housing is left out where the City marks it, and so are counts of homes that cannot fit the building's size.`,
    source: { name: 'City of Cape Town building plan approvals', url: PLANS },
  }
}
