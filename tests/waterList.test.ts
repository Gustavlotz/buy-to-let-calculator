import { describe, expect, it } from 'vitest'
import { countAlerts, readSuburbs } from '../scripts/waterList.ts'

const NOW = new Date('2026-12-22T12:00:00Z')
const alert = (Id: number, changes: object = {}) => ({
  Id,
  service_area: 'Water & Sanitation',
  title: 'Burst Water Main',
  area: 'FILLER',
  start_timestamp: '2026-12-08T12:00:00.000Z',
  request_number: null,
  ...changes,
})
const filler = Array.from({ length: 1000 }, (_, i) => alert(i))
const count = (...alerts: object[]) => countAlerts([...filler, ...alerts], NOW)

describe('countAlerts', () => {
  it('counts alerts with the same request number once', () => {
    const area = 'STRAND '
    expect(
      count(
        alert(2001, { area, request_number: '91' }),
        alert(2002, { area, request_number: '91' }),
        alert(2003, { area, request_number: '92' }),
        alert(2004, { area }),
        alert(2005, { area }),
      ),
    ).toEqual(
      new Map([
        ['FILLER', 1000],
        ['STRAND', 4],
      ]),
    )
  })
  it.each([
    { start_timestamp: '2025-12-22T11:59:00.000Z' },
    { start_timestamp: '2026-12-22T12:01:00.000Z' },
    { service_area: 'Electricity' },
    { title: 'Broken Sewer' },
  ])('leaves out %j', (changes) => {
    expect(count(alert(2001, { area: 'STRAND', ...changes }))).toEqual(new Map([['FILLER', 1000]]))
  })
  it('counts from exactly a year ago', () => {
    const start_timestamp = '2025-12-22T12:00:00.000Z'
    expect(count(alert(2001, { area: 'STRAND', start_timestamp })).get('STRAND')).toBe(1)
  })
  it('rejects a source that has stopped', () => {
    const later = new Date(NOW.getTime() + 1)
    expect(() => countAlerts(filler, later)).toThrow('no water alerts after 2026-12-08')
  })
  it('rejects a list that is too short or not a list', () => {
    expect(() => countAlerts(filler.slice(1), NOW)).toThrow('only 999 water alerts')
    expect(() => countAlerts({ error: 'busy' }, NOW)).toThrow('did not send a list')
  })
})

describe('readSuburbs', () => {
  const ring = [
    [18, -34],
    [19, -34],
    [19, -33],
  ]
  const feature = (name: string, type = 'Polygon', coordinates: unknown = [ring]) => ({
    properties: { OFC_SBRB_NAME: name },
    geometry: { type, coordinates },
  })
  const others = Array.from({ length: 698 }, (_, i) => feature(`Suburb ${i}`))

  it('adds the counts to the outlines', () => {
    const features = [
      feature('EVERSDAL '),
      feature('STRAND', 'MultiPolygon', [[ring], [ring]]),
      ...others,
    ]
    const suburbs = readSuburbs({ features }, new Map([['EVERSDAL', 51]]))
    expect(suburbs).toHaveLength(700)
    expect(suburbs.slice(0, 2)).toEqual([
      { name: 'EVERSDAL', alerts: 51, polygons: [[ring]] },
      { name: 'STRAND', alerts: 0, polygons: [[ring], [ring]] },
    ])
  })
  it('rejects a map that is incomplete', () => {
    expect(() => readSuburbs({ features: others }, new Map())).toThrow('only 698 suburbs')
    expect(() => readSuburbs({ error: { code: 400 } }, new Map())).toThrow('only 0 suburbs')
  })
})
