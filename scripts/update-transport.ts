/**
 * Saves the cities' transport lists and OpenStreetMap's stops where the app can read them.
 * `modules/areaLists.ts` runs this by itself; it skips every part that was checked recently.
 * A part that fails stays as it was, and the next run tries that part again.
 */
import type { TransportList } from '../app/location/transport/index.ts'
import { downloadJson, isPaused } from './overpass.ts'
import { isCheckDue, readSaved, save } from './savedList.ts'
import { LIST_VERSION, PARTS, readAnswer, type Download } from './transportList.ts'

type Parts = TransportList['parts']

const FILE = 'transport.json'
const LICENCE =
  'Contains data © OpenStreetMap contributors, available under the Open Database Licence (https://opendatacommons.org/licenses/odbl/1-0/)'
/** For the whole run, because a build waits for it. What is left is done the next time. */
const deadline = AbortSignal.timeout(180_000)

async function download(item: Download): Promise<ReturnType<Download['read']>> {
  return readAnswer(item, await downloadJson(item, 'transport-list-update/1.0', deadline))
}

async function updatePart(name: string, downloads: Download[]): Promise<Parts> {
  try {
    const found = await Promise.all(downloads.map((item) => download(item)))
    const part = {
      checkedOn: new Date().toISOString(),
      stops: found.flatMap(({ stops = [] }) => stops),
      routes: found.flatMap(({ routes = [] }) => routes),
    }
    return { [name]: part }
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown problem'
    console.warn(`Transport: could not update ${name}. ${reason}. It will be tried again later.`)
    return {}
  }
}

const saved = await readSaved<TransportList>(FILE)
let parts: Parts = saved?.version === LIST_VERSION ? saved.parts : {}

async function saveParts(updated: Parts, osmFailedOn?: string): Promise<void> {
  parts = { ...parts, ...updated }
  const missing = Object.keys(PARTS).filter((name) => !parts[name])
  const list: TransportList = {
    version: LIST_VERSION,
    licence: LICENCE,
    parts,
    missing,
    ...(osmFailedOn && { osmFailedOn }),
  }
  await save(FILE, list)
  const names = Object.keys(updated)
  if (names.length > 0) console.log(`Transport: saved ${names.join(', ')}.`)
}

const isOsm = (name: string) => name.startsWith('osm')
const isOsmPaused = isPaused(saved?.osmFailedOn, new Date())
const due = Object.entries(PARTS).filter(
  ([name]) => isCheckDue(parts[name]?.checkedOn, new Date()) && !(isOsm(name) && isOsmPaused),
)
if (due.length > 0) console.log('Transport: checking for new lists…')
const cities = due.filter(([name]) => !isOsm(name)).map((part) => updatePart(...part))
const updated = Object.assign({}, ...(await Promise.all(cities))) as Parts
if (Object.keys(updated).length > 0) await saveParts(updated, saved?.osmFailedOn)
// Overpass allows few requests at a time and is slow, so save after each one.
let osmFailedOn: string | undefined
for (const part of due.filter(([name]) => isOsm(name))) {
  const found = await updatePart(...part)
  if (Object.keys(found).length === 0) osmFailedOn = new Date().toISOString()
  await saveParts(found, osmFailedOn)
}
