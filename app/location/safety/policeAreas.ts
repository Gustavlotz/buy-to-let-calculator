import { createListLoader, isInPolygon, type Coordinates } from '../shared'
import type { PoliceAreas } from './crimeTypes'

export const loadPoliceAreas = createListLoader<PoliceAreas>(
  '/police-areas.json',
  'map of police areas',
)

/** The name of the station whose area has the place in it. */
export function findStationFor({ areas }: PoliceAreas, place: Coordinates): string | undefined {
  return areas.find(({ polygons }) => polygons.some((polygon) => isInPolygon(polygon, place)))
    ?.station
}
