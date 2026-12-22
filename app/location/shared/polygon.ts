import type { Coordinates } from './distance'

/** Longitude, then latitude. */
export type Position = [number, number]
/** The outline, then any holes. */
export type Polygon = Position[][]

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

export function isInPolygon([outline = [], ...holes]: Polygon, place: Coordinates): boolean {
  return isInRing(outline, place) && !holes.some((hole) => isInRing(hole, place))
}
