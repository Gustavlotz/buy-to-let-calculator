import { queryArcGis } from '../shared'
import type { DevelopmentSource } from './developmentTypes'

/** Townships proposed but not yet approved or proclaimed, without dates. Checked 2026-12-23. */
const TOWNSHIPS = 'https://ags.joburg.org.za/server/rest/services/Property/MapServer/28'
const NEARBY_KM = 2

interface Township {
  OBJECTID: number
  TOWN_NAME_DESC: string | null
  TOWNSHIP_TYPE: string
}

export const findJohannesburgTownships: DevelopmentSource = async (place, signal) => {
  const townships = await queryArcGis<Township>(
    TOWNSHIPS,
    "Johannesburg's map of proposed townships",
    {
      // "Special" zoning is often mixed use with homes.
      where: "TOWNSHIP_TYPE LIKE 'RESIDENTIAL%' OR TOWNSHIP_TYPE = 'SPECIAL'",
      geometry: `${place.longitude},${place.latitude}`,
      geometryType: 'esriGeometryPoint',
      inSR: '4326',
      distance: String(NEARBY_KM * 1000),
      units: 'esriSRUnit_Meter',
      spatialRel: 'esriSpatialRelIntersects',
      outFields: 'OBJECTID,TOWN_NAME_DESC,TOWNSHIP_TYPE',
      orderByFields: 'TOWN_NAME_DESC',
    },
    signal,
  )
  return {
    area: `Within ${NEARBY_KM} km`,
    planned: townships.map((township) => ({
      id: String(township.OBJECTID),
      name: township.TOWN_NAME_DESC ?? 'Unnamed township',
      detail: `zoned ${township.TOWNSHIP_TYPE.toLowerCase()}`,
      homes: null,
      flats: 0,
      stage: 'proposed township',
      date: null,
      expected: null,
    })),
    building: null,
    updatedOn: null,
    caveat:
      'These are areas proposed for development. The City gives no dates and no number of homes, and "special" zoning may have no homes at all. Building plans on existing stands are not included.',
    sources: [{ name: 'City of Johannesburg proposed townships', url: TOWNSHIPS }],
  }
}
