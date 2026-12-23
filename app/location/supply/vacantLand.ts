import { findMunicipality, queryArcGis, within, type Place } from '../shared'

const NEARBY_KM = 1
const M2_PER_HECTARE = 10_000
/** Council approved these areas in January 2023. Checked 2026-12-23. */
const CAPE_TOWN =
  'https://citymaps.capetown.gov.za/agsext/rest/services/Theme_Based/ODP_SPLIT_11/MapServer/13'
const EKURHULENI =
  'https://gis.ekurhuleni.gov.za/arcgis/rest/services/Ekurhuleni/Ekurhuleni_Propety_Data_Map/MapServer/1'

export interface VacantLand {
  radiusKm: number
  /** Each use, or one for all when the source does not say. The largest is first. */
  groups: { use: string; count: number; hectares: number }[]
  caveat: string
  source: { name: string; url: string }
}
type LandSource = (place: Place, signal?: AbortSignal) => Promise<VacantLand>

const findCapeTownLand: LandSource = async (place, signal) => {
  const rows = await queryArcGis<{ TYPE: string | null; AREA_HCTR: number | null }>(
    CAPE_TOWN,
    "Cape Town's map of development areas",
    { ...within(place, NEARBY_KM), outFields: 'TYPE,AREA_HCTR', orderByFields: 'OBJECTID' },
    signal,
  )
  const groups = Map.groupBy(rows, ({ TYPE }) => TYPE?.trim() || 'Use not given')
  return {
    radiusKm: NEARBY_KM,
    groups: [...groups]
      .map(([use, areas]) => ({
        use,
        count: areas.length,
        hectares: areas.reduce((sum, { AREA_HCTR }) => sum + (AREA_HCTR ?? 0), 0),
      }))
      .toSorted((a, b) => b.hectares - a.hectares),
    caveat:
      'This is empty or partly built land that the City marked for development in its plans of January 2023, so some may be built on by now. The sizes are of whole areas, which can reach further than the search. Other empty land is not listed.',
    source: { name: 'City of Cape Town new development areas', url: CAPE_TOWN },
  }
}

const findEkurhuleniLand: LandSource = async (place, signal) => {
  const [total] = await queryArcGis<{ STANDS: number; AREA: number | null }>(
    EKURHULENI,
    "Ekurhuleni's map of stands",
    {
      ...within(place, NEARBY_KM),
      where: "LANDUSE = 'VACANT'",
      outStatistics: JSON.stringify([
        { statisticType: 'count', onStatisticField: 'OBJECTID', outStatisticFieldName: 'STANDS' },
        { statisticType: 'sum', onStatisticField: 'SHAPE_Area', outStatisticFieldName: 'AREA' },
      ]),
    },
    signal,
  )
  return {
    radiusKm: NEARBY_KM,
    groups: total?.STANDS
      ? [
          {
            use: 'Vacant stands',
            count: total.STANDS,
            hectares: (total.AREA ?? 0) / M2_PER_HECTARE,
          },
        ]
      : [],
    caveat:
      'The City gives the land use of only about one in ten stands, so there can be far more vacant land than this. It does not say when each stand was checked. The sizes are of whole stands, which can reach further than the search.',
    source: { name: 'City of Ekurhuleni stands', url: EKURHULENI },
  }
}

/** By the Demarcation Board's code for the municipality. */
const SOURCES = new Map<string, LandSource>([
  ['CPT', findCapeTownLand],
  ['EKU', findEkurhuleniLand],
])

/** Land near the place that can still be built on, or null where no public source is known. */
export async function findVacantLand(
  place: Place,
  signal?: AbortSignal,
): Promise<VacantLand | null> {
  const municipality = await findMunicipality(place, signal)
  const source = SOURCES.get(municipality?.code ?? '')
  return source ? source(place, signal) : null
}
