import { setTimeout as wait } from 'node:timers/promises'

export const OVERPASS = 'https://overpass-api.de/api/interpreter'
/** Every build waits for this, so leave an overloaded server alone for a while. */
const PAUSE_AFTER_FAILURE = 60 * 60 * 1000
const TIMEOUT = 90_000
/** An overloaded Overpass refuses at once, and often accepts a little later. */
const BUSY = new Set([429, 502, 503, 504])
const RETRIES = 4
const PAUSE = 10_000

export const isPaused = (failedOn: string | undefined, now: Date): boolean =>
  now.getTime() - Date.parse(failedOn ?? '') < PAUSE_AFTER_FAILURE

/** Asks again while the server is busy, until the deadline. `query` is for Overpass only. */
export async function downloadJson(
  { url, query }: { url: string; query?: string },
  client: string,
  deadline: AbortSignal,
  retries = RETRIES,
): Promise<unknown> {
  const { host } = new URL(url)
  const response = await fetch(url, {
    // Overpass refuses requests that do not name a client.
    headers: { 'User-Agent': client },
    ...(query && { method: 'POST', body: new URLSearchParams({ data: query }) }),
    signal: AbortSignal.any([deadline, AbortSignal.timeout(TIMEOUT)]),
  })
  if (BUSY.has(response.status) && retries > 0) {
    await wait(PAUSE, undefined, { signal: deadline })
    return downloadJson({ url, query }, client, deadline, retries - 1)
  }
  if (!response.ok) throw new Error(`${host} answered with status ${response.status}`)
  return response.json().catch(() => {
    throw new Error(`${host} did not send a list`)
  })
}
