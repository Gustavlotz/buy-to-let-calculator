async function fetchList<T>(url: string, name: string, isUsable: (list: T) => boolean): Promise<T> {
  const response = await fetch(url)
  // Without a server, some hosts answer every address with the app's own page.
  const isJson = response.ok && response.headers.get('Content-Type')?.includes('json')
  const list = isJson ? ((await response.json()) as T) : undefined
  if (list === undefined || !isUsable(list)) {
    // A published site has the list from the start or not at all.
    const hint = import.meta.dev
      ? ' The first download takes about a minute, so try again shortly.'
      : ''
    throw new Error(`The ${name} is not available.${hint}`)
  }
  return list
}

/** Reads a list once and keeps it until the page is closed, but tries again after a failure. */
export function createListLoader<T>(
  url: string,
  name: string,
  isUsable: (list: T) => boolean = () => true,
): () => Promise<T> {
  let list: Promise<T> | undefined
  return () => {
    list ??= fetchList<T>(url, name, isUsable).catch((error: unknown) => {
      list = undefined
      throw error
    })
    return list
  }
}
