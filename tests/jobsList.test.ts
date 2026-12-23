import { gridDisk } from 'h3-js'
import { describe, expect, it } from 'vitest'
import { findYear, readMetro } from '../scripts/jobsList.ts'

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

describe('readMetro', () => {
  it('turns hexagons into points with whole jobs', () => {
    const [first] = readMetro(rows()).areas
    expect(first?.jobs).toBe(12)
    expect(first?.latitude).toBeCloseTo(-33.9, 0)
    expect(first?.longitude).toBeCloseTo(18.5, 0)
  })
  it('counts a hidden number as none, but keeps the area', () => {
    const { unplacedShare, areas } = readMetro(rows('<10'))
    expect(areas).toHaveLength(127)
    expect(areas.every(({ jobs }) => jobs === 0)).toBe(true)
    expect(unplacedShare).toBe(0)
  })
  it('gives the share of the jobs without a hexagon', () => {
    const unplaced = { hex7: 'Unknown Sub-Municipal Location', display: 127 }
    const { unplacedShare, areas } = readMetro([...rows(3), unplaced, null])
    expect(unplacedShare).toBe(0.25)
    expect(areas).toHaveLength(127)
  })
  it('rejects counts that it cannot read', () => {
    expect(() => readMetro(rows('many'))).toThrow('not a number')
    expect(() => readMetro(rows(-1))).toThrow('not a number')
  })
  it('rejects a list that is too short or not a list', () => {
    expect(() => readMetro(rows().slice(0, 99))).toThrow('only 99 areas')
    expect(() => readMetro({ detail: 'produced no data' })).toThrow('did not send a list')
  })
})
