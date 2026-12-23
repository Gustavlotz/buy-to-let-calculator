import { type Coordinates, createListLoader, distanceKm } from '../shared'

/** The file that `scripts/update-jobs.ts` saves. */
export interface JobsList {
  version: number
  checkedOn: string
  /** The tax year that the job counts are for. */
  year: number
  metros: MetroJobs[]
}

export interface MetroJobs {
  /** The fraction of the metro's jobs that the source could not place in an area. */
  unplacedShare: number
  /** The middle of each area of about 5 km², with its formal jobs. */
  areas: (Coordinates & { jobs: number })[]
}

export interface NearbyJobs {
  year: number
  /** Null where the list has no figures. */
  jobs: number | null
  /** Of the metro that the place is in. Absent where the list has no figures. */
  unplacedShare?: number
}

/** The source spreads jobs over postal code areas, so a smaller circle would look too exact. */
export const JOBS_RADIUS_KM = 10
/** Neighbouring areas are 2 to 3 km apart, so a place further from all of them is not covered. */
const COVERED_KM = 3

const loadList = createListLoader<JobsList>(
  '/jobs-list.json',
  'list of jobs',
  // A list from an older version has one flat list of areas.
  (list) => 'metros' in list,
)

export async function findJobs(place: Coordinates): Promise<NearbyJobs> {
  const { year, metros } = await loadList()
  const nearby = metros
    .flatMap(({ unplacedShare, areas }) =>
      areas.map((area) => ({
        jobs: area.jobs,
        distance: distanceKm(place, area),
        unplacedShare,
      })),
    )
    .filter(({ distance }) => distance <= JOBS_RADIUS_KM)
    .toSorted((a, b) => a.distance - b.distance)
  const [nearest] = nearby
  if (!nearest || nearest.distance > COVERED_KM) return { year, jobs: null }
  return {
    year,
    jobs: nearby.reduce((total, area) => total + area.jobs, 0),
    unplacedShare: nearest.unplacedShare,
  }
}
