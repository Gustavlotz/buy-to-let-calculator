import { isNearPolygon, queryArcGis } from '../shared'
import { findSuburb, loadWaterList } from '../water'
import { addMonths, toDay, today, yearsAgo } from './developmentDates'
import type { Development, DevelopmentSource } from './developmentTypes'

/** The City's building plan approvals since July 2014, without coordinates. Checked 2026-12-23. */
const PLANS =
  'https://services6.arcgis.com/nyYfO9SxHU2ChQd9/arcgis/rest/services/Building_Plan_Approvals_2014_to_2025/FeatureServer/0'
const NAME = "Cape Town's building plans"
const NEARBY_KM = 1
/** Older plans may have been dropped, or finished without being recorded. */
const PLANNED_YEARS = 2
const BUILDING_YEARS = 3
const FINISHED_YEARS = 2
/** Work can start long after the approval. */
const APPROVED_YEARS = 5
/** Some plans give the whole estate's homes for one block, such as 1 008 homes in 800 m². */
const MIN_HOME_M2 = 10
/** How long the middle half of the City's finished plans for 2 or more homes took. See the README. */
const STAGES = {
  approved: { from: 8, to: 24 },
  started: { from: 6, to: 18 },
}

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
  Completion_Date: string | null
  /** Free text that says whether it is subsidised housing. */
  RDP___LCH_Indicator: string | null
}

function readDay(text: string): string {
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
function groupByErf(
  plans: { plan: Plan; date: string }[],
  stage: keyof typeof STAGES | 'finished',
): Development[] {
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
      stage,
      date,
      expected: null,
    }
    byErf.set(id, {
      ...found,
      homes: homes === null ? found.homes : (found.homes ?? 0) + homes,
      flats: found.flats + (isFlats(plan) ? (homes ?? 0) : 0),
      date: found.date && found.date > date ? found.date : date,
    })
  }
  const developments = [...byErf.values()].toSorted((a, b) => (b.homes ?? 0) - (a.homes ?? 0))
  if (stage === 'finished') return developments
  const { from, to } = STAGES[stage]
  return developments.map((found) => {
    if (!found.date || (found.homes ?? 0) < 2) return found
    return {
      ...found,
      expected: { from: addMonths(found.date, from), to: addMonths(found.date, to) },
    }
  })
}

const finishedYears = (): number[] => {
  const year = Number(today().slice(0, 4))
  return Array.from({ length: FINISHED_YEARS + 1 }, (_, index) => year - index)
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
  const fetchPlans = async (...conditions: string[]) => {
    const query = {
      where: [
        "Primary_Category__ = 'Residential'",
        'Number_of_Units > 0',
        `Suburb IN (${names})`,
        ...conditions,
      ].join(' AND '),
      outFields:
        'Case_Title,Suburb,Secondary_Category__,Building_Work_Descri,Type_of_Work_Description,Number_of_Units,Area_of_New_Work,Approval_Date,Commencement_Date,Completion_Date,RDP___LCH_Indicator',
      orderByFields: 'ObjectId',
    }
    const rows = await queryArcGis<Plan>(PLANS, NAME, query, signal)
    return rows.filter((plan) => !isSubsidised(plan))
  }
  const [plans, completed, updatedOn] = await Promise.all([
    fetchPlans(
      'Completion_Date IS NULL',
      'OCC_Issued_Date IS NULL',
      `Approval_Date >= DATE '${yearsAgo(APPROVED_YEARS)}'`,
    ),
    // The date is text, so the server can only match the year in it.
    fetchPlans(
      `(${finishedYears()
        .map((year) => `Completion_Date LIKE '%/${year}%'`)
        .join(' OR ')})`,
    ),
    fetchUpdatedOn(signal),
  ])
  const planned = plans
    .filter((plan) => !plan.Commencement_Date)
    .map((plan) => ({ plan, date: toDay(plan.Approval_Date) }))
    .filter(({ date }) => date >= yearsAgo(PLANNED_YEARS))
  const building = plans
    .map((plan) => ({ plan, date: readDay(plan.Commencement_Date ?? '') }))
    .filter(({ date }) => date >= yearsAgo(BUILDING_YEARS))
  const finished = completed
    .map((plan) => ({ plan, date: readDay(plan.Completion_Date ?? '') }))
    .filter(({ date }) => date >= yearsAgo(FINISHED_YEARS))

  const others = suburbs.length - (own ? 1 : 0)
  const nearby = `${others} ${others === 1 ? 'suburb' : 'suburbs'} within ${NEARBY_KM} km`
  return {
    area: [own, others && nearby].filter(Boolean).join(' and '),
    planned: groupByErf(planned, 'approved'),
    building: groupByErf(building, 'started'),
    finished: groupByErf(finished, 'finished'),
    updatedOn,
    caveat: `Planned means approved in the last ${PLANNED_YEARS} years with no recorded start. Being built means started in the last ${BUILDING_YEARS} years with no recorded completion, and approved in the last ${APPROVED_YEARS}. Finished means completed in the last ${FINISHED_YEARS} years. The City does not record every start or completion, so some of these may be further along. It files a few plans under another suburb name or none, and those are missing here. Subsidised housing is left out where the City marks it, and so are counts of homes that cannot fit the building's size. The City gives no expected completion. The estimate is how long the middle half of its finished plans for two or more homes took: ${STAGES.approved.from} to ${STAGES.approved.to} months from approval, or ${STAGES.started.from} to ${STAGES.started.to} from the start. Plans that never finished are not counted, so expect it to be later rather than earlier.`,
    sources: [{ name: 'City of Cape Town building plan approvals', url: PLANS }],
  }
}
