/**
 * Saves the Department of Basic Education's school list where the app can read it.
 * `modules/areaLists.ts` runs this by itself; it does nothing if the last check was recent.
 * If anything goes wrong the saved list stays as it was, and the next run tries again.
 */
import { createHash } from 'node:crypto'
import type { SchoolList } from '../app/location/schools/index.ts'
import { isCheckDue, readSaved, save } from './savedList.ts'
import { findDownload, LIST_VERSION, readSchoolList } from './schoolList.ts'

const PAGE = 'https://www.education.gov.za/Programmes/EMIS/EMISDownloads.aspx'
const FILE = 'schools.json'

async function download(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(180_000) })
  if (!response.ok) throw new Error(`education.gov.za answered with status ${response.status}`)
  return response
}

async function update(saved: SchoolList | null): Promise<string> {
  const page = await download(PAGE)
  const spreadsheet = await download(findDownload(await page.text(), PAGE))
  const bytes = new Uint8Array(await spreadsheet.arrayBuffer())
  const fingerprint = createHash('sha256').update(bytes).digest('hex')
  const checkedOn = new Date().toISOString()
  if (saved?.version === LIST_VERSION && saved.fingerprint === fingerprint) {
    await save(FILE, { ...saved, checkedOn })
    return 'the saved list is still the latest.'
  }
  const list = readSchoolList(bytes)
  await save(FILE, { version: LIST_VERSION, fingerprint, checkedOn, ...list })
  return `saved ${list.schools.length} schools from the list dated ${list.listDate}.`
}

const saved = await readSaved<SchoolList>(FILE)
if (saved?.version !== LIST_VERSION || isCheckDue(saved.checkedOn, new Date())) {
  console.log('Schools: checking for a new official list…')
  try {
    console.log(`Schools: ${await update(saved)}`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown problem'
    const outcome = saved ? 'Keeping the saved list' : 'There is no saved list yet'
    console.warn(`Schools: could not update. ${reason}. ${outcome}; the next start tries again.`)
  }
}
