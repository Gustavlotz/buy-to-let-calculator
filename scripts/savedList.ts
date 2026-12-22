import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'

const CHECK_EVERY_DAYS = 30
const folder = new URL('../.data/', import.meta.url)

/** `checkedOn` is when the last successful check was made, if there was one. */
export function isCheckDue(checkedOn: string | undefined, now: Date): boolean {
  const days = (now.getTime() - Date.parse(checkedOn ?? '')) / (24 * 60 * 60 * 1000)
  return Number.isNaN(days) || days >= CHECK_EVERY_DAYS
}

/** Whatever the file holds, so check its version before using it. */
export async function readSaved<T>(name: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(new URL(name, folder), 'utf8')) as T
  } catch {
    return null
  }
}

/** Written beside the old file and then swapped, so the app never reads half a list. */
export async function save(name: string, list: object): Promise<void> {
  await mkdir(folder, { recursive: true })
  const partial = new URL(`${name}.${process.pid}.tmp`, folder)
  await writeFile(partial, JSON.stringify(list))
  await rename(partial, new URL(name, folder))
}
