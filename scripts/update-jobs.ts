/**
 * Saves the number of formal jobs in each part of the metros where the app can read it.
 * `modules/areaLists.ts` runs this by itself; it does nothing if the last check was recent.
 * If anything goes wrong the saved list stays as it was, and the next run tries again.
 */
import type { JobsList } from '../app/location/jobs/index.ts'
import { findYear, LIST_VERSION, METROS, readMetro } from './jobsList.ts'
import { isCheckDue, readSaved, save } from './savedList.ts'

const API = 'https://api.spatialtaxdata.org.za/api/'
const FILE = 'jobs.json'

async function download(path: string): Promise<unknown> {
  const response = await fetch(new URL(path, API), { signal: AbortSignal.timeout(60_000) })
  if (!response.ok) throw new Error(`spatialtaxdata.org.za answered with status ${response.status}`)
  return response.json()
}

async function downloadMetro(metro: string, year: number) {
  const query = new URLSearchParams({
    taxdata_modelname: 'hex7_fte',
    cat_b: metro,
    year: String(year),
    // Required, but only used for comparisons.
    secondyear: String(year),
    viewas: 'Absolute',
    spatial: 'hex7',
    output: 'fte',
  })
  return readMetro(await download(`map-explorer/?${query}`))
}

async function update(): Promise<string> {
  const year = findYear(await download('metro-year/'))
  const metros = await Promise.all(METROS.map((metro) => downloadMetro(metro, year)))
  const list: JobsList = {
    version: LIST_VERSION,
    checkedOn: new Date().toISOString(),
    year,
    metros,
  }
  await save(FILE, list)
  return `saved ${metros.flatMap(({ areas }) => areas).length} areas for ${year}.`
}

const saved = await readSaved<JobsList>(FILE)
if (saved?.version !== LIST_VERSION || isCheckDue(saved.checkedOn, new Date())) {
  console.log('Jobs: checking for new figures…')
  try {
    console.log(`Jobs: ${await update()}`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown problem'
    const outcome = saved ? 'Keeping the saved list' : 'There is no saved list yet'
    console.warn(`Jobs: could not update. ${reason}. ${outcome}; the next start tries again.`)
  }
}
