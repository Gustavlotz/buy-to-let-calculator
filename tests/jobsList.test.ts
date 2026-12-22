import { gridDisk } from 'h3-js'
import { describe, expect, it } from 'vitest'
import { findYear, readAreas } from '../scripts/jobsList.ts'

const CAPE_TOWN = '87ad36000ffffff'
const rows = (display: unknown = 12.4) =>
  gridDisk(CAPE_TOWN, 6).map((hex7) => ({ hex7, display, cat_b: 'CPT' }))

describe('findYear', () => {
  it('takes the year before the latest', () => {
    expect(findYear([{ taxyear: 2025 }, { taxyear: 2023 }, { taxyear: 2024 }])).toBe(2024)
  })
  it.each([[[]], [[{ year: 2025 }]], [{ detail: 'Not found' }]])('rejects %j', (answer) => {
    expect(() => findYear(answer)).toThrow('The source did not')
  })
})

describe('readAreas', () => {
  it('turns hexagons into points with whole jobs', () => {
    const [first] = readAreas(rows())
    expect(first?.jobs).toBe(12)
    expect(first?.latitude).toBeCloseTo(-33.9, 0)
    expect(first?.longitude).toBeCloseTo(18.5, 0)
  })
  it('counts a hidden number as none, but keeps the area', () => {
    const areas = readAreas(rows('<10'))
    expect(areas).toHaveLength(127)
    expect(areas.every(({ jobs }) => jobs === 0)).toBe(true)
  })
  it('leaves out rows without a hexagon', () => {
    expect(
      readAreas([...rows(), { hex7: 'Unknown Sub-Municipal Location', display: 5 }, null]),
    ).toHaveLength(127)
  })
  it('rejects counts that it cannot read', () => {
    expect(() => readAreas(rows('many'))).toThrow('not a number')
    expect(() => readAreas(rows(-1))).toThrow('not a number')
  })
  it('rejects a list that is too short or not a list', () => {
    expect(() => readAreas(rows().slice(0, 99))).toThrow('only 99 areas')
    expect(() => readAreas({ detail: 'produced no data' })).toThrow('did not send a list')
  })
})
