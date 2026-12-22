/**
 * Saves the cities' transport lists and OpenStreetMap's stops where the app can read them.
 * `modules/areaLists.ts` runs this by itself; it skips every part that was checked recently.
 * A part that fails stays as it was, and the next run tries that part again.
 */
import { setTimeout as wait } from 'node:timers/promises'
import type { TransportList } from '../app/location/transport/index.ts'
import { isCheckDue, readSaved, save } from './savedList.ts'
import { LIST_VERSION, PARTS, readAnswer, type Download } from './transportList.ts'

type Parts = TransportList['parts']

const FILE = 'transport.json'
const LICENCE =
  'Contains data © OpenStreetMap contributors, available under the Open Database Licence (https://opendatacommons.org/licenses/odbl/1-0/)'
const TIMEOUT = 90_000
/** For the whole run, because a build waits for it. What is left is done the next time. */
const deadline = AbortSignal.timeout(180_000)
/** An overloaded Overpass refuses at once, and often accepts a little later. */
const BUSY = new Set([429, 502, 503, 504])
const RETRIES = 4
const PAUSE = 10_000
const OSM_PAUSE = 60 * 60 * 1000

async function download(item: Download, retries = RETRIES): Promise<ReturnType<Download['read']>> {
  const { url, query } = item
  const { host } = new URL(url)
  const response = await fetch(url, {
    // Overpass refuses requests that do not name a client.
    headers: { 'User-Agent': 'transport-list-update/1.0' },
    ...(query && { method: 'POST', body: new URLSearchParams({ data: query }) }),
    signal: AbortSignal.any([deadline, AbortSignal.timeout(TIMEOUT)]),
  })
  if (BUSY.has(response.status) && retries > 0) {
    await wait(PAUSE, undefined, { signal: deadline })
    return download(item, retries - 1)
  }
  if (!response.ok) throw new Error(`${host} answered with status ${response.status}`)
  const answer: unknown = await response.json().catch(() => {
    throw new Error(`${host} did not send a list`)
  })
  return readAnswer(item, answer)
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
/** Every build waits for this, so leave an overloaded server alone for a while. */
const isOsmPaused = Date.now() - Date.parse(saved?.osmFailedOn ?? '') < OSM_PAUSE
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
