import { cellToLatLng, isValidCell } from 'h3-js'
import type { JobsList } from '../app/location/jobs/index.ts'

/** Raise this when the saved format changes, so that older files are downloaded again. */
export const LIST_VERSION = 1
/** Mangaung is a metro too, but the source has no small areas for it. */
export const METROS = ['CPT', 'JHB', 'TSH', 'EKU', 'ETH', 'NMA', 'BUF']
/** The smallest of these metros has more than 170. */
const MIN_AREAS = 100

type JobArea = JobsList['areas'][number]

function readRows(answer: unknown): Record<string, unknown>[] {
  if (!Array.isArray(answer)) throw new Error('The source did not send a list')
  return answer.filter((row) => typeof row === 'object' && row !== null) as Record<
    string,
    unknown
  >[]
}

/** The year before the latest, because the latest still misses employers who file late. */
export function findYear(answer: unknown): number {
  const years = readRows(answer).map(({ taxyear }) => Number(taxyear))
  const latest = Math.max(...years)
  if (!Number.isInteger(latest)) throw new Error('The source did not list its years')
  return latest - 1
}

/** The source writes "<10" where a number could identify an employer. */
function readJobs(value: unknown): number {
  if (value === '<10') return 0
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error('The source sent a job count that is not a number')
  }
  return Math.round(value)
}

/** Turns one metro's hexagons into points, so that the app does not need the hexagon library. */
export function readAreas(answer: unknown): JobArea[] {
  const areas = readRows(answer)
    .filter(({ hex7 }) => typeof hex7 === 'string' && isValidCell(hex7))
    .map(({ hex7, display }) => {
      const [latitude, longitude] = cellToLatLng(hex7 as string)
      return {
        latitude: Number(latitude.toFixed(5)),
        longitude: Number(longitude.toFixed(5)),
        jobs: readJobs(display),
      }
    })
  if (areas.length < MIN_AREAS) throw new Error(`The source sent only ${areas.length} areas`)
  return areas
}
