import { createListLoader, type Coordinates } from '../shared'
import type { PoliceAreas, Polygon, Position } from './crimeTypes'

export const loadPoliceAreas = createListLoader<PoliceAreas>(
  '/police-areas.json',
  'map of police areas',
)

/** Counts how often a line from the point to the east crosses the ring. */
function isInRing(ring: Position[], { latitude, longitude }: Coordinates): boolean {
  let isInside = false
  let [fromX, fromY] = ring.at(-1) ?? [0, 0]
  for (const [x, y] of ring) {
    const isBetween = y > latitude !== fromY > latitude
    if (isBetween && longitude < ((fromX - x) * (latitude - y)) / (fromY - y) + x) {
      isInside = !isInside
    }
    ;[fromX, fromY] = [x, y]
  }
  return isInside
}

function isInPolygon([outline = [], ...holes]: Polygon, place: Coordinates): boolean {
  return isInRing(outline, place) && !holes.some((hole) => isInRing(hole, place))
}

/** The name of the station whose area has the place in it. */
export function findStationFor({ areas }: PoliceAreas, place: Coordinates): string | undefined {
  return areas.find(({ polygons }) => polygons.some((polygon) => isInPolygon(polygon, place)))
    ?.station
}
