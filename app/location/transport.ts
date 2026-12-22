export type SourceId = 'capeTown' | 'johannesburg' | 'ekurhuleni' | 'durban' | 'osm'

export interface ListedStop {
  name: string
  kind: 'train' | 'bus' | 'taxi' | 'junction'
  source: SourceId
  /** Such as the operator, the fares or the street. */
  about?: string
  /** When it was surveyed, if the source says. */
  year?: number
  latitude: number
  longitude: number
}

export interface ListedRoute {
  name: string
  kind: 'bus' | 'taxi'
  source: SourceId
  /** Lines of [longitude, latitude] points. */
  paths: [number, number][][]
}

/** What one download gave. Each is checked and kept by itself, so one can fail alone. */
export interface TransportPart {
  checkedOn: string
  stops: ListedStop[]
  routes: ListedRoute[]
}

/** The file that `scripts/update-transport.ts` saves. */
export interface TransportList {
  version: number
  /** Required by OpenStreetMap's licence, which also covers this file. */
  licence: string
  parts: Record<string, TransportPart>
  /** Names of the parts that have never been downloaded. */
  missing: string[]
  /** When OpenStreetMap last failed, so that it is not asked again at once. */
  osmFailedOn?: string
}
