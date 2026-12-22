import type {
  ListedRoute,
  ListedStop,
  SourceId,
  TransportPart,
} from '../app/location/transport/index.ts'
import { toTitleCase } from './schoolList.ts'

/** Raise this when the saved fields change, so that saved lists are rebuilt. */
export const LIST_VERSION = 1

interface Feature {
  attributes: Record<string, string | number | null>
  geometry?: { x?: number; y?: number; paths?: [number, number][][] }
}
type Found = Partial<Pick<TransportPart, 'stops' | 'routes'>>

export interface Download {
  url: string
  /** Sent to Overpass; the city servers need only the address. */
  query?: string
  /** Fewer results than this means a broken download or a changed layout. */
  fewest: number
  read: (rows: unknown[]) => Found
}

const text = ({ attributes }: Feature, key: string): string =>
  String(attributes[key] ?? '')
    .replaceAll(/\s+/g, ' ')
    .trim()

function toYear(date: string | number | null | undefined): number | undefined {
  return typeof date === 'number' ? new Date(date).getUTCFullYear() : undefined
}

const toName = (name: string): string => toTitleCase(name).replace(/ station$/i, '')

type Details = Pick<ListedStop, 'name' | 'about' | 'year'>

/** City layers of points. Rows that `describe` gives no name are left out. */
const readStops =
  (source: SourceId, kind: ListedStop['kind'], describe: (row: Feature) => Details | null) =>
  (rows: unknown[]): Found => ({
    stops: (rows as Feature[]).flatMap((row) => {
      const details = describe(row)
      const { x, y } = row.geometry ?? {}
      if (!details?.name || x === undefined || y === undefined) return []
      return [{ ...details, kind, source, latitude: y, longitude: x }]
    }),
  })

const readRoutes =
  (source: SourceId, kind: ListedRoute['kind'], toRouteName: (row: Feature) => string) =>
  (rows: unknown[]): Found => ({
    routes: (rows as Feature[]).flatMap((row) => {
      const name = toRouteName(row)
      const paths = row.geometry?.paths
      return name && paths ? [{ name, kind, source, paths }] : []
    }),
  })

interface Trip {
  from: string
  to: string
  fare: number
  year: number
}

function describeTrips(trips: Trip[]): string {
  const fares = trips.map(({ fare }) => fare).filter((fare) => fare > 0)
  const [low, high] = [Math.min(...fares), Math.max(...fares)]
  const range = low === high ? `R${low}` : `R${low} to R${high}`
  const count = new Set(trips.map(({ to }) => to)).size
  const destinations = `${count} ${count === 1 ? 'destination' : 'destinations'}`
  return fares.length > 0 ? `${destinations}, ${range}` : destinations
}

/** One row for each trip surveyed between two ranks. Some ranks appear only as a destination. */
export function readFares(rows: unknown[]): Found {
  const ranks = new Map<string, Pick<ListedStop, 'name' | 'latitude' | 'longitude'>>()
  const trips = (rows as Feature[]).map((row): Trip => {
    const addRank = (end: string, prefix: string): string => {
      const id = text(row, `${end}_Rank_Ref_No`)
      const latitude = Number(row.attributes[`${prefix}___Y_Coordinate`])
      const longitude = Number(row.attributes[`${prefix}___X_Coordinate`])
      if (id && latitude && longitude) {
        ranks.set(id, { name: text(row, `${end}_Rank_Name`), latitude, longitude })
      }
      return id
    }
    return {
      from: addRank('Origin', 'O'),
      to: addRank('Destination', 'D'),
      fare: Number(row.attributes.Fare),
      year: toYear(row.attributes.Survey_Date) ?? 0,
    }
  })
  const stops = Array.from(ranks, ([id, rank]): ListedStop => {
    const departures = trips.filter(({ from }) => from === id)
    const years = trips.filter(({ from, to }) => from === id || to === id).map(({ year }) => year)
    return {
      ...rank,
      kind: 'taxi',
      source: 'capeTown',
      about: departures.length > 0 ? describeTrips(departures) : 'Destination only in the survey',
      year: Math.max(...years) || undefined,
    }
  })
  return { stops }
}

const readJohannesburgRanks = readStops('johannesburg', 'taxi', (row) => ({
  name: text(row, 'Name_of_Fa'),
  about: [text(row, 'Type_of_fa'), text(row, 'Street_add')].filter(Boolean).join(', '),
  year: toYear(row.attributes.Date_of_su),
}))

interface Element {
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Record<string, string>
}

function findOsmKind(tags: Record<string, string>): ListedStop['kind'] {
  if (tags.railway) return 'train'
  if (tags.highway === 'motorway_junction') return 'junction'
  return tags.amenity === 'taxi' ? 'taxi' : 'bus'
}

const UNNAMED: Partial<Record<ListedStop['kind'], string>> = {
  bus: 'Bus stop',
  taxi: 'Taxi rank',
}

export function readOsm(rows: unknown[]): Found {
  return {
    stops: (rows as Element[]).flatMap((element): ListedStop[] => {
      const { tags = {} } = element
      const { lat, lon } = element.center ?? element
      const isClosed = [tags.disused, tags.abandoned].includes('yes')
      // Such as steam trains and the Cape Point funicular.
      const isForTourists = tags.tourism !== undefined || tags.usage === 'tourism'
      const kind = findOsmKind(tags)
      const name = tags.name ?? tags.ref ?? UNNAMED[kind]
      if (!name || lat === undefined || lon === undefined || isClosed || isForTourists) return []
      const about = tags.network ?? tags.operator
      const stop: ListedStop = {
        name: kind === 'train' ? toName(name) : name,
        kind,
        source: 'osm',
        // About a metre.
        latitude: Number(lat.toFixed(5)),
        longitude: Number(lon.toFixed(5)),
      }
      return [about ? { ...stop, about } : stop]
    }),
  }
}

const CAPE_TOWN =
  'https://citymaps.capetown.gov.za/agsext/rest/services/Theme_Based/Transport/MapServer'
const FARES =
  'https://services6.arcgis.com/nyYfO9SxHU2ChQd9/arcgis/rest/services/Minibus_taxi_fares_surveyed_between_2023_2025_Rev2_06112026/FeatureServer'
const JOHANNESBURG = 'https://ags.joburg.org.za/server/rest/services/Transportation/MapServer'
const EKURHULENI = 'https://gis.ekurhuleni.gov.za/arcgis/rest/services/GMS/GMS/MapServer'
const DURBAN = 'https://services3.arcgis.com/HO0zfySJshlD6Twu/arcgis/rest/services'
const OVERPASS = 'https://overpass-api.de/api/interpreter'

/** Everything, with lines simplified to about 30 m so that the file stays small. */
const layer = (address: string) =>
  `${address}/query?${new URLSearchParams({
    where: '1=1',
    outFields: '*',
    outSR: '4326',
    geometryPrecision: '4',
    maxAllowableOffset: '0.0003',
    f: 'json',
  })}`
/** A box is far quicker for Overpass than the country's border. It includes some neighbours. */
const osm = (filter: string, fewest: number): Download => ({
  url: OVERPASS,
  query: `[out:json][timeout:170][bbox:-35,16,-22,33];${filter}out center tags;`,
  fewest,
  read: readOsm,
})

export const PARTS: Record<string, Download[]> = {
  capeTown: [
    {
      url: layer(`${CAPE_TOWN}/4`),
      fewest: 700,
      read: readStops('capeTown', 'bus', (row) => ({
        // Each platform has a row: "Promenade 1" and "Promenade 2".
        name: text(row, 'STOP_STS') === 'Active' ? text(row, 'STOP_NAME').replace(/ \d$/, '') : '',
        about: 'MyCiTi',
      })),
    },
    {
      url: layer(`${CAPE_TOWN}/3`),
      fewest: 60,
      read: readRoutes('capeTown', 'bus', (row) =>
        text(row, 'RT_STS') === 'Active' ? `${text(row, 'RT_NMBR')} ${text(row, 'RT_NAME')}` : '',
      ),
    },
    {
      url: layer(`${CAPE_TOWN}/5`),
      fewest: 1000,
      read: readRoutes('capeTown', 'taxi', (row) =>
        toTitleCase([text(row, 'ORGN'), text(row, 'DSTN')].filter(Boolean).join(' – ')),
      ),
    },
    { url: layer(`${FARES}/0`), fewest: 170, read: readFares },
  ],
  johannesburg: [
    { url: layer(`${JOHANNESBURG}/56`), fewest: 35, read: readJohannesburgRanks },
    { url: layer(`${JOHANNESBURG}/58`), fewest: 500, read: readJohannesburgRanks },
    {
      url: layer(`${JOHANNESBURG}/6`),
      fewest: 40,
      // The city's list has no names for these.
      read: readStops('johannesburg', 'bus', () => ({ name: 'Rea Vaya station' })),
    },
  ],
  ekurhuleni: [
    {
      url: layer(`${EKURHULENI}/128`),
      fewest: 45,
      read: readStops('ekurhuleni', 'taxi', (row) => ({
        name: toTitleCase(text(row, 'NAME')),
        about: toTitleCase(text(row, 'PHYSICAL_A')),
      })),
    },
    {
      url: layer(`${EKURHULENI}/129`),
      fewest: 110,
      read: readRoutes('ekurhuleni', 'taxi', (row) => `Route ${text(row, 'LINENAME')}`),
    },
    {
      url: layer(`${EKURHULENI}/111`),
      fewest: 150,
      read: readStops('ekurhuleni', 'train', (row) => ({
        // The others belong to Transnet, which carries freight.
        name: text(row, 'ENTITY') === 'PRASA' ? toName(text(row, 'PLACENAME')) : '',
      })),
    },
  ],
  durban: [
    {
      url: layer(`${DURBAN}/Bus_Taxi_Ranks/FeatureServer/0`),
      fewest: 28,
      // The rows also have people's names and phone numbers. Never save those.
      read: (rows) => {
        const describe = (type: string) => (row: Feature) =>
          text(row, 'TYPE') === type
            ? {
                name: text(row, 'NAME'),
                about: text(row, 'ROUTE'),
                year: toYear(row.attributes.DATE_),
              }
            : null
        const taxis = readStops('durban', 'taxi', describe('Taxi'))(rows)
        const buses = readStops('durban', 'bus', describe('Bus'))(rows)
        return { stops: [...(taxis.stops ?? []), ...(buses.stops ?? [])] }
      },
    },
    {
      url: layer(`${DURBAN}/Railway_Stations/FeatureServer/0`),
      fewest: 65,
      read: readStops('durban', 'train', (row) => ({
        name: toName(text(row, 'RAILWAY_ST')),
        year: Number.parseInt(text(row, 'DATA_OF_V')) || undefined,
      })),
    },
  ],
  osmStations: [osm('nwr["railway"~"^(station|halt)$"];', 500)],
  osmRanks: [osm('nwr["amenity"~"^(taxi|bus_station)$"];', 150)],
  osmBusStops: [osm('node["highway"="bus_stop"];', 2500)],
  osmJunctions: [osm('node["highway"="motorway_junction"];', 1000)],
}

/** What an answer has, or an error when it is not the expected list. */
export function readAnswer({ fewest, read }: Download, answer: unknown): Found {
  const { features, elements, error, remark } = answer as {
    features?: unknown[]
    elements?: unknown[]
    error?: { message?: string }
    remark?: string
  }
  if (error) throw new Error(error.message ?? 'The server reported a problem')
  // Overpass sends what it has so far when it runs out of time or memory.
  if (remark?.includes('error')) throw new Error(remark)
  const found = read(features ?? elements ?? [])
  const count = (found.stops?.length ?? 0) + (found.routes?.length ?? 0)
  if (count < fewest) throw new Error(`Only ${count} results, which looks wrong`)
  return found
}
