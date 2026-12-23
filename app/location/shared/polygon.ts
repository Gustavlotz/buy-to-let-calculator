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

const KM_PER_DEGREE = 111.2

/** Whether the place is in the polygon or within `km` of its outline. Good enough for short distances. */
export function isNearPolygon(polygon: Polygon, place: Coordinates, km: number): boolean {
  if (isInPolygon(polygon, place)) return true
  const kmPerLongitude = KM_PER_DEGREE * Math.cos((place.latitude * Math.PI) / 180)
  // Kilometres from the place, which is at 0, 0.
  const corners = (polygon[0] ?? []).map(([longitude, latitude]) => [
    (longitude - place.longitude) * kmPerLongitude,
    (latitude - place.latitude) * KM_PER_DEGREE,
  ]) as Position[]
  return corners.some(([x, y], index) => {
    const [fromX, fromY] = corners.at(index - 1) ?? [x, y]
    const [stepX, stepY] = [x - fromX, y - fromY]
    const length = stepX ** 2 + stepY ** 2
    const along = length ? Math.min(1, Math.max(0, -(fromX * stepX + fromY * stepY) / length)) : 0
    return Math.hypot(fromX + along * stepX, fromY + along * stepY) <= km
  })
}
