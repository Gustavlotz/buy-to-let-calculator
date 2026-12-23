interface Answer<T> {
  features?: { attributes: T }[]
  exceededTransferLimit?: boolean
}

/** Every row that matches, from a public map server. `name` says in a problem which one it is. */
export async function queryArcGis<T>(
  layer: string,
  name: string,
  query: Record<string, string>,
  signal?: AbortSignal,
): Promise<T[]> {
  const readFrom = async (offset: number): Promise<T[]> => {
    const page = new URLSearchParams({
      ...query,
      returnGeometry: 'false',
      resultOffset: String(offset),
      f: 'json',
    })
    const response = await fetch(`${layer}/query?${page}`, { signal }).catch((error: unknown) => {
      if (signal?.aborted) throw error
      throw new Error(`Could not reach ${name}. Check your connection.`)
    })
    // These servers report their errors with status 200 and no features.
    const answer = response.ok ? ((await response.json()) as Answer<T>) : {}
    if (!answer.features) throw new Error(`${name} did not answer the search`)
    const rows = answer.features.map(({ attributes }) => attributes)
    const hasMore = answer.exceededTransferLimit === true && rows.length > 0
    return hasMore ? [...rows, ...(await readFrom(offset + rows.length))] : rows
  }
  return readFrom(0)
}
