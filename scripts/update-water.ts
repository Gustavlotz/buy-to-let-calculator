/**
 * Saves how many unplanned water alerts each Cape Town suburb had, and its outline, where the app can read it.
 * `modules/areaLists.ts` runs this by itself; it does nothing if the last check was recent.
 * If anything goes wrong the saved list stays as it was, and the next run tries again.
 */
import type { WaterList } from '../app/location/water/waterTypes.ts'
import { isCheckDue, readSaved, save } from './savedList.ts'
import { countAlerts, LIST_VERSION, readSuburbs } from './waterList.ts'

/** The oldest version of the feed. The newest has the same alerts in 242 MB instead of 19 MB. */
const ALERTS = 'https://service-alerts.cct-datascience.xyz/coct-service_alerts-all-unplanned.json'
/** Outlines are simplified to about 10 m. */
const SUBURBS = `https://citymaps.capetown.gov.za/agsext/rest/services/Theme_Based/Political_Administrative_Boundaries/MapServer/4/query?${new URLSearchParams(
  {
    where: '1=1',
    outFields: 'OFC_SBRB_NAME',
    outSR: '4326',
    maxAllowableOffset: '0.0001',
    geometryPrecision: '5',
    f: 'geojson',
  },
)}`
const FILE = 'water.json'

async function download(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) throw new Error(`Cape Town answered with status ${response.status}`)
  return response.json()
}

async function update(): Promise<string> {
  const now = new Date()
  const [alerts, map] = await Promise.all([download(ALERTS), download(SUBURBS)])
  const suburbs = readSuburbs(map, countAlerts(alerts, now))
  const list: WaterList = { version: LIST_VERSION, checkedOn: now.toISOString(), suburbs }
  await save(FILE, list)
  return `saved counts for ${suburbs.length} suburbs.`
}

const saved = await readSaved<WaterList>(FILE)
if (saved?.version !== LIST_VERSION || isCheckDue(saved.checkedOn, new Date())) {
  console.log('Water: checking for new alerts…')
  try {
    console.log(`Water: ${await update()}`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown problem'
    const outcome = saved ? 'Keeping the saved list' : 'There is no saved list yet'
    console.warn(`Water: could not update. ${reason}. ${outcome}; the next start tries again.`)
  }
}
