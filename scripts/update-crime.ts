/**
 * Saves the crime figures of each police station, and the map of their areas, where the app can
 * read them. `modules/areaLists.ts` runs this by itself; it does nothing if the last check was recent.
 * If anything goes wrong the saved lists stay as they were, and the next run tries again.
 */
import { parquetReadObjects } from 'hyparquet'
import type { CrimeList, PoliceAreas } from '../app/location/safety/index.ts'
import {
  CATEGORIES,
  LIST_VERSION,
  readCrimeList,
  readPoliceAreas,
  type CountRow,
} from './crimeList.ts'
import { isCheckDue, readSaved, save } from './savedList.ts'

const SOURCE = 'https://raw.githubusercontent.com/gab-wyk/za-stats/main/data/canonical/'
const FILE = 'crime.json'
const AREAS_FILE = 'police-areas.json'

async function download(name: string): Promise<Response> {
  const response = await fetch(new URL(name, SOURCE), { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`GitHub answered with status ${response.status} for ${name}`)
  return response
}

async function downloadCounts(): Promise<CountRow[]> {
  const file = await (await download('counts.parquet')).arrayBuffer()
  const rows = (await parquetReadObjects({
    file,
    columns: ['station_id', 'category', 'period', 'count'],
  })) as CountRow[]
  return rows.filter(({ category }) => CATEGORIES.includes(category))
}

async function update(): Promise<string> {
  const [rows, stations, population, map] = await Promise.all([
    downloadCounts(),
    download('stations.csv').then((response) => response.text()),
    download('area_population.csv').then((response) => response.text()),
    download('areas.geojson').then((response): Promise<unknown> => response.json()),
  ])
  const areas = readPoliceAreas(map, stations)
  const list: CrimeList = {
    ...readCrimeList(rows, stations, population),
    checkedOn: new Date().toISOString(),
  }
  await save(AREAS_FILE, areas)
  await save(FILE, list)
  return `saved ${list.stations.length} stations for the years from ${list.years[0]} to ${list.years.at(-1)}.`
}

const saved = await readSaved<CrimeList>(FILE)
const savedAreas = await readSaved<PoliceAreas>(AREAS_FILE)
if (
  saved?.version !== LIST_VERSION ||
  savedAreas?.version !== LIST_VERSION ||
  isCheckDue(saved.checkedOn, new Date())
) {
  console.log('Crime: checking for new figures…')
  try {
    console.log(`Crime: ${await update()}`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown problem'
    const outcome = saved ? 'Keeping the saved list' : 'There is no saved list yet'
    console.warn(`Crime: could not update. ${reason}. ${outcome}; the next start tries again.`)
  }
}
