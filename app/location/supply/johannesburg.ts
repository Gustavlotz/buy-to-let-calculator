import { formatDay } from '../../format'
import { queryArcGis, within, type Place } from '../shared'
import type { Development, DevelopmentSource } from './developmentTypes'
import {
  findJohannesburgPlans,
  findNewestPlanDay,
  JOHANNESBURG_PLANS,
  MIN_PLAN_M2,
  PLAN_YEARS,
} from './johannesburgPlans'

/** Townships proposed but not yet approved or proclaimed, without dates. Checked 2026-12-23. */
const TOWNSHIPS = 'https://ags.joburg.org.za/server/rest/services/Property/MapServer/28'
const NEARBY_KM = 2

interface Township {
  OBJECTID: number
  TOWN_NAME_DESC: string | null
  TOWNSHIP_TYPE: string
}

async function findTownships(place: Place, signal?: AbortSignal): Promise<Development[]> {
  const townships = await queryArcGis<Township>(
    TOWNSHIPS,
    "Johannesburg's map of proposed townships",
    {
      ...within(place, NEARBY_KM),
      // "Special" zoning is often mixed use with homes.
      where: "TOWNSHIP_TYPE LIKE 'RESIDENTIAL%' OR TOWNSHIP_TYPE = 'SPECIAL'",
      outFields: 'OBJECTID,TOWN_NAME_DESC,TOWNSHIP_TYPE',
      orderByFields: 'TOWN_NAME_DESC',
    },
    signal,
  )
  return townships.map((township) => ({
    id: String(township.OBJECTID),
    name: township.TOWN_NAME_DESC ?? 'Unnamed township',
    detail: `zoned ${township.TOWNSHIP_TYPE.toLowerCase()}`,
    homes: null,
    flats: 0,
    stage: 'proposed township',
    date: null,
    expected: null,
  }))
}

export const findJohannesburgDevelopments: DevelopmentSource = async (place, signal) => {
  const [plans, townships, newestDay] = await Promise.all([
    findJohannesburgPlans(place, NEARBY_KM, signal),
    findTownships(place, signal),
    findNewestPlanDay(signal),
  ])
  const withPlans = new Set(plans.map(({ township }) => township))
  const newest = newestDay
    ? `The newest building plan decision in the City's data is from ${formatDay(newestDay)}. `
    : ''
  return {
    area: `Within ${NEARBY_KM} km`,
    planned: [...plans, ...townships.filter(({ name }) => !withPlans.has(name))],
    building: null,
    finished: null,
    updatedOn: null,
    caveat: `${newest}Building plans are for new residential buildings of at least ${MIN_PLAN_M2} m², with a decision in the last ${PLAN_YEARS} years and no final inspection yet. Smaller buildings and houses with their own plan are left out, and a few very large houses may be included. The City does not say how many homes a plan has or when building starts, so some may be under way or finished, and there is no expected completion. Proposed townships have no dates, and "special" zoning may have no homes at all.`,
    sources: [
      { name: 'City of Johannesburg building plans', url: JOHANNESBURG_PLANS },
      { name: 'City of Johannesburg proposed townships', url: TOWNSHIPS },
    ],
  }
}
