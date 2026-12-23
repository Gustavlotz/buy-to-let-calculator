import type { Coordinates } from '../shared'

const URL_OF_AREAS =
  'https://gis.westerncape.gov.za/server3/rest/services/DOCS/DOCS_NHW_BoundaryCapture_ProdSystem/MapServer/0/query'

export interface WatchArea {
  name: string
  isVerified: boolean
  /** The year its boundary was last changed. */
  year: number | null
}

interface Answer {
  features?: {
    attributes: { NHW_Name: string; Status: number; Date_Edited: number | null }
  }[]
}

/** Matches the map's test records: "Test 909 NHW" and "Testing Structure" on 2026-12-23. */
const TEST_RECORD = /^test(?:ing)?\b/i

/** Roughly, so a place just over the border is also looked up. */
const isInWesternCape = ({ latitude, longitude }: Coordinates) =>
  latitude > -35 && latitude < -30.4 && longitude > 17.7 && longitude < 24.3

/** The neighbourhood watches that cover the place, or null outside the only province with a map. */
export async function findWatchAreas(
  place: Coordinates,
  signal?: AbortSignal,
): Promise<WatchArea[] | null> {
  if (!isInWesternCape(place)) return null
  const query = new URLSearchParams({
    geometry: `${place.longitude},${place.latitude}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: 'NHW_Name,Status,Date_Edited',
    returnGeometry: 'false',
    f: 'json',
  })
  const response = await fetch(`${URL_OF_AREAS}?${query}`, { signal })
  // The server reports its errors with status 200 and no features.
  const { features } = response.ok ? ((await response.json()) as Answer) : {}
  if (!features) throw new Error('The Western Cape map did not answer the search')
  const areas = features
    .map(({ attributes: { NHW_Name, Status, Date_Edited } }) => ({
      name: NHW_Name,
      isVerified: Status === 1,
      year: Date_Edited === null ? null : new Date(Date_Edited).getFullYear(),
    }))
    .filter(({ name }) => !TEST_RECORD.test(name))
    .toSorted(
      (a, b) => Number(a.isVerified) - Number(b.isVerified) || (a.year ?? 0) - (b.year ?? 0),
    )
  // The map has several records of some watches. The last one here is kept: verified, then newest.
  return [...new Map(areas.map((area) => [area.name, area])).values()]
}
