/**
 * Saves the Department of Basic Education's school list where the app can read it.
 * `modules/schoolList.ts` runs this by itself; it does nothing if the last check was recent.
 * If anything goes wrong the saved list stays as it was, and the next run tries again.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import type { SchoolList } from '../app/location/schools.ts'
import { findDownload, isCheckDue, LIST_VERSION, readSchoolList } from './schoolList.ts'

const PAGE = 'https://www.education.gov.za/Programmes/EMIS/EMISDownloads.aspx'
const folder = new URL('../.data/', import.meta.url)
const file = new URL('schools.json', folder)

async function download(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(180_000) })
  if (!response.ok) throw new Error(`education.gov.za answered with status ${response.status}`)
  return response
}

async function readSaved(): Promise<SchoolList | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as SchoolList
  } catch {
    return null
  }
}

/** Written beside the old file and then swapped, so the app never reads half a list. */
async function save(list: SchoolList): Promise<void> {
  await mkdir(folder, { recursive: true })
  const partial = new URL(`schools.${process.pid}.tmp`, folder)
  await writeFile(partial, JSON.stringify(list))
  await rename(partial, file)
}

async function update(saved: SchoolList | null): Promise<string> {
  const page = await download(PAGE)
  const spreadsheet = await download(findDownload(await page.text(), PAGE))
  const bytes = new Uint8Array(await spreadsheet.arrayBuffer())
  const fingerprint = createHash('sha256').update(bytes).digest('hex')
  const checkedOn = new Date().toISOString()
  if (saved?.version === LIST_VERSION && saved.fingerprint === fingerprint) {
    await save({ ...saved, checkedOn })
    return 'the saved list is still the latest.'
  }
  const list = readSchoolList(bytes)
  await save({ version: LIST_VERSION, fingerprint, checkedOn, ...list })
  return `saved ${list.schools.length} schools from the list dated ${list.listDate}.`
}

const saved = await readSaved()
if (isCheckDue(saved, new Date())) {
  console.log('Schools: checking for a new official list…')
  try {
    console.log(`Schools: ${await update(saved)}`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown problem'
    const outcome = saved ? 'Keeping the saved list' : 'There is no saved list yet'
    console.warn(`Schools: could not update. ${reason}. ${outcome}; the next start tries again.`)
  }
}
