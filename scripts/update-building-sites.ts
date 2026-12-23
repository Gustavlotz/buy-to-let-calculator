/**
 * Saves OpenStreetMap's building sites and empty land where the app can read them.
 * `modules/areaLists.ts` runs this by itself; it does nothing if the last check was recent.
 * If anything goes wrong the saved list stays as it was, and a later run tries again.
 */
import type { BuildingSiteList } from '../app/location/supply/buildingSiteTypes.ts'
import { LIST_VERSION, QUERY, readSites } from './buildingSiteList.ts'
import { downloadJson, isPaused, OVERPASS } from './overpass.ts'
import { isCheckDue, readSaved, save } from './savedList.ts'

const FILE = 'building-sites.json'
const LICENCE =
  'Contains data © OpenStreetMap contributors, available under the Open Database Licence (https://opendatacommons.org/licenses/odbl/1-0/)'

const now = new Date()
const saved = await readSaved<BuildingSiteList>(FILE)
const list: BuildingSiteList =
  saved?.version === LIST_VERSION
    ? saved
    : { version: LIST_VERSION, checkedOn: '', licence: LICENCE, sites: [] }

if (isCheckDue(list.checkedOn, now) && !isPaused(list.failedOn, now)) {
  console.log('Building sites: checking for a new list…')
  try {
    const request = { url: OVERPASS, query: QUERY }
    const deadline = AbortSignal.timeout(180_000)
    const sites = readSites(await downloadJson(request, 'building-site-update/1.0', deadline), now)
    await save(FILE, { ...list, checkedOn: now.toISOString(), failedOn: undefined, sites })
    console.log(`Building sites: saved ${sites.length}.`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown problem'
    console.warn(`Building sites: could not update. ${reason}. It will be tried again later.`)
    await save(FILE, { ...list, failedOn: new Date().toISOString() })
  }
}
