import { describe, expect, it } from 'vitest'
import type { Position } from '../shared'
import type { PoliceAreas } from './crimeTypes'
import { findStationFor } from './policeAreas'

const square = (from: number, to: number): Position[] => [
  [from, from],
  [to, from],
  [to, to],
  [from, to],
  [from, from],
]
const list: PoliceAreas = {
  version: 1,
  areas: [
    { station: 'Ring', polygons: [[square(0, 10), square(4, 6)]] },
    { station: 'Middle', polygons: [[square(4, 6)]] },
    { station: 'Islands', polygons: [[square(20, 21)], [square(30, 31)]] },
    {
      station: 'Slope',
      polygons: [
        [
          [
            [40, 40],
            [50, 40],
            [40, 60],
            [40, 40],
          ],
        ],
      ],
    },
  ],
}

describe('findStationFor', () => {
  it.each([
    [2, 1, 'Ring'],
    [5, 8, 'Ring'],
    [5, 5, 'Middle'],
    [30.5, 30.2, 'Islands'],
    [50, 44, 'Slope'],
    [50, 46, undefined],
    [45, 47, 'Slope'],
    [45, 48, undefined],
    [5, 11, undefined],
    [5, -1, undefined],
    [11, 5, undefined],
  ])('finds the area at %s, %s', (latitude, longitude, station) => {
    expect(findStationFor(list, { latitude, longitude })).toBe(station)
  })
})
