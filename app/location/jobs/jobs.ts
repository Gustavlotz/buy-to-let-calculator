import { type Coordinates, createListLoader, distanceKm } from '../shared'

/** The file that `scripts/update-jobs.ts` saves. */
export interface JobsList {
  version: number
  checkedOn: string
  /** The tax year that the job counts are for. */
  year: number
  /** The middle of each area of about 5 km², with its formal jobs. */
  areas: (Coordinates & { jobs: number })[]
}

export interface NearbyJobs {
  year: number
  /** Null where the list has no figures. */
  jobs: number | null
}

/** The source spreads jobs over postal code areas, so a smaller circle would look too exact. */
export const JOBS_RADIUS_KM = 10
/** Neighbouring areas are 2 to 3 km apart, so a place further from all of them is not covered. */
const COVERED_KM = 3

const loadList = createListLoader<JobsList>('/jobs-list.json', 'list of jobs')

export async function findJobs(place: Coordinates): Promise<NearbyJobs> {
  const { year, areas } = await loadList()
  const nearby = areas
    .map((area) => ({ jobs: area.jobs, distance: distanceKm(place, area) }))
    .filter(({ distance }) => distance <= JOBS_RADIUS_KM)
  if (!nearby.some(({ distance }) => distance <= COVERED_KM)) return { year, jobs: null }
  return { year, jobs: nearby.reduce((total, area) => total + area.jobs, 0) }
}
