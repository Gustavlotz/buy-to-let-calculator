type RequestOptions = Omit<RequestInit, 'headers'> & { headers: Record<string, string> }

/** Calls a Google Maps Platform API and gives its answer, or throws with Google's own message. */
export async function requestGoogle<T>(
  apiKey: string,
  url: string,
  init: RequestOptions,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { 'X-Goog-Api-Key': apiKey, ...init.headers },
  })
  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const failure = body as { error?: { message?: string } } | null
    throw new Error(failure?.error?.message ?? `Google answered with status ${response.status}`)
  }
  return body as T
}
