import type { Coordinates } from './distance'

const URL_OF_MUNICIPALITIES =
  'https://services7.arcgis.com/oeoyTUJC8HEeYsRB/arcgis/rest/services/MDB_L_ocal_Municipalities_2026/FeatureServer/0/query'

/** The Demarcation Board's codes, such as WC024 and DC2. A metro has no district. */
export interface Municipality {
  code: string
  district: string
}

interface Answer {
  features?: { attributes: { CAT_B: string; DISTRICT: string } }[]
}

/** The municipality that the place is in, or null outside South Africa. */
export async function findMunicipality(
  place: Coordinates,
  signal?: AbortSignal,
): Promise<Municipality | null> {
  const query = new URLSearchParams({
    geometry: `${place.longitude},${place.latitude}`,
    geometryType: 'esriGeometryPoint',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: 'CAT_B,DISTRICT',
    returnGeometry: 'false',
    f: 'json',
  })
  const response = await fetch(`${URL_OF_MUNICIPALITIES}?${query}`, { signal }).catch(
    (error: unknown) => {
      if (signal?.aborted) throw error
      throw new Error('Could not reach the map of municipalities. Check your connection.')
    },
  )
  // The server reports its errors with status 200 and no features.
  const { features } = response.ok ? ((await response.json()) as Answer) : {}
  if (!features) throw new Error('The map of municipalities did not answer the search')
  const [found] = features
  return found ? { code: found.attributes.CAT_B, district: found.attributes.DISTRICT } : null
}
