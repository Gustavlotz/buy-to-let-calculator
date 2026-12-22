import { createListLoader, findMunicipality, type Coordinates } from '../shared'
import type { MunicipalFigures, MunicipalList } from './municipalTypes'

export interface MunicipalServices extends Pick<MunicipalList, 'year' | 'typical' | 'updatedOn'> {
  /** Null outside South Africa, or where the Treasury has no audits. */
  figures: MunicipalFigures | null
}

const loadList = createListLoader<MunicipalList>(
  '/municipal-list.json',
  'list of municipal figures',
  // A list from an older version has no date, and the Treasury's terms ask for one.
  (list) => 'updatedOn' in list,
)

export async function findMunicipalServices(
  place: Coordinates,
  signal?: AbortSignal,
): Promise<MunicipalServices> {
  const [municipality, { municipalities, year, typical, updatedOn }] = await Promise.all([
    findMunicipality(place, signal),
    loadList(),
  ])
  const figures = (municipality && municipalities[municipality.code]) ?? null
  return { year, typical, updatedOn, figures }
}
