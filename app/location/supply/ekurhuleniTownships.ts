import { formatInput } from '../../format'
import { queryArcGis, within } from '../shared'
import { toDay, yearsAgo } from './developmentDates'
import type { DevelopmentSource } from './developmentTypes'

/** Layer 6 has the proposed townships and layer 3 the stands in them. Checked 2026-12-23. */
const MAP =
  'https://gis.ekurhuleni.gov.za/arcgis/rest/services/Ekurhuleni/Ekurhuleni_Propety_Data_Map/MapServer'
const NAME = "Ekurhuleni's map of proposed townships"
const NEARBY_KM = 2
/** Some of the townships were mapped in 2007 and never changed since. */
const MAPPED_YEARS = 5
const OTHER_USES = "'INDUSTRIAL','COMMERCIAL','AGRICULTURAL','AGRICULTURE'"

interface Township {
  TOWNSHIP: string
  PRIME_USE: string | null
  MODIFY_DATE: number
}
interface StandCount {
  TOWNSHIP: string
  STANDS: number
}

async function countStands(names: string[], signal?: AbortSignal): Promise<Map<string, number>> {
  if (!names.length) return new Map()
  const list = names.map((name) => `'${name.replaceAll("'", "''")}'`).join(',')
  const counts = await queryArcGis<StandCount>(
    `${MAP}/3`,
    NAME,
    {
      where: `TOWNSHIP IN (${list})`,
      groupByFieldsForStatistics: 'TOWNSHIP',
      outStatistics: JSON.stringify([
        { statisticType: 'count', onStatisticField: 'OBJECTID', outStatisticFieldName: 'STANDS' },
      ]),
      orderByFields: 'TOWNSHIP',
    },
    signal,
  )
  return new Map(counts.map(({ TOWNSHIP, STANDS }) => [TOWNSHIP, STANDS]))
}

function describe(use: string | null, stands: number | undefined): string {
  const known = use?.trim() && use !== 'UNKNOWN' ? use.toLowerCase() : ''
  const count = stands && `${formatInput(stands)} ${stands === 1 ? 'stand' : 'stands'}`
  return [known, count].filter(Boolean).join(', ')
}

export const findEkurhuleniTownships: DevelopmentSource = async (place, signal) => {
  const rows = await queryArcGis<Township>(
    `${MAP}/6`,
    NAME,
    {
      ...within(place, NEARBY_KM),
      where: `MODIFY_DATE >= DATE '${yearsAgo(MAPPED_YEARS)}' AND (PRIME_USE IS NULL OR PRIME_USE NOT IN (${OTHER_USES}))`,
      outFields: 'TOWNSHIP,PRIME_USE,MODIFY_DATE',
      orderByFields: 'MODIFY_DATE',
    },
    signal,
  )
  // A township can be drawn in several parts. The last one here is the newest.
  const townships = [...new Map(rows.map((row) => [row.TOWNSHIP, row])).values()]
  const stands = await countStands(
    townships.map(({ TOWNSHIP }) => TOWNSHIP),
    signal,
  )
  return {
    area: `Within ${NEARBY_KM} km`,
    planned: townships
      .toSorted(
        (a, b) =>
          (stands.get(b.TOWNSHIP) ?? 0) - (stands.get(a.TOWNSHIP) ?? 0) ||
          b.MODIFY_DATE - a.MODIFY_DATE,
      )
      .map(({ TOWNSHIP, PRIME_USE, MODIFY_DATE }) => ({
        id: TOWNSHIP,
        name: TOWNSHIP,
        detail: describe(PRIME_USE, stands.get(TOWNSHIP)),
        homes: null,
        flats: 0,
        stage: 'proposed township, map changed',
        date: toDay(MODIFY_DATE),
        expected: null,
      })),
    building: null,
    finished: null,
    updatedOn: null,
    caveat: `These are proposed townships that the City mapped or changed in the last ${MAPPED_YEARS} years. It counts stands, not homes: a stand can hold one house or a whole complex of flats, and some stands are roads or parks. The City often does not say what the land is for, so some may not be for homes. It gives no building dates, so there is no expected completion.`,
    sources: [{ name: 'City of Ekurhuleni proposed townships', url: `${MAP}/6` }],
  }
}
