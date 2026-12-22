import { createListLoader, findMunicipality, type Coordinates } from '../shared'
import type { MunicipalFigures, MunicipalList } from './municipalTypes'

export interface MunicipalServices extends Pick<MunicipalList, 'year' | 'typical'> {
  /** Null outside South Africa, or where the Treasury has no audits. */
  figures: MunicipalFigures | null
}

const loadList = createListLoader<MunicipalList>(
  '/municipal-list.json',
  'list of municipal figures',
)

export async function findMunicipalServices(
  place: Coordinates,
  signal?: AbortSignal,
): Promise<MunicipalServices> {
  const [municipality, { year, typical, municipalities }] = await Promise.all([
    findMunicipality(place, signal),
    loadList(),
  ])
  return { year, typical, figures: (municipality && municipalities[municipality.code]) ?? null }
}
