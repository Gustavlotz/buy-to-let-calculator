import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findSuburb, findWaterAlerts, typicalCount } from './waterAlerts'
import type { WaterList } from './waterTypes'

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)
const place = { latitude: -34, longitude: 18.5 }
const AROUND = '(18.4 -34.1, 18.6 -34.1, 18.6 -33.9, 18.4 -33.9, 18.4 -34.1)'
const HOLE = '(18.49 -34.01, 18.51 -34.01, 18.51 -33.99, 18.49 -33.99, 18.49 -34.01)'
const AWAY = '(18.7 -34.1, 18.8 -34.1, 18.8 -33.9, 18.7 -34.1)'

const alert = (changes: object = {}) => ({
  Id: 1,
  service_area: 'Water & Sanitation',
  title: 'Unplanned Maintenance -  Burst pipe',
  area: 'ELSEWHERE',
  location: '•\tMain Road ',
  planned: false,
  status: 'Open',
  start_timestamp: '2026-12-22T14:30:00.000Z',
  forecast_end_timestamp: '2026-12-22T20:30:00.000Z',
  geospatial_footprint: `POLYGON (${AROUND})`,
  ...changes,
})
const find = (unplanned: object[], planned: object[] = []) => {
  fetchMock.mockImplementation((url) =>
    Promise.resolve(Response.json((url as string).endsWith('/unplanned') ? unplanned : planned)),
  )
  return findWaterAlerts(place, 'HOUT BAY')
}

beforeEach(() => {
  fetchMock.mockReset()
})

const list = (...alerts: number[]): WaterList => ({
  version: 1,
  checkedOn: '',
  suburbs: alerts.map((count, i) => ({
    name: `Suburb ${i}`,
    alerts: count,
    // Squares of one degree, from west to east.
    polygons: [
      [
        [
          [i, 0],
          [i + 1, 0],
          [i + 1, 1],
          [i, 1],
        ],
      ],
    ],
  })),
})

describe('findSuburb', () => {
  it('finds the suburb around the place', () => {
    expect(findSuburb(list(5, 6), { latitude: 0.5, longitude: 1.5 })?.name).toBe('Suburb 1')
    expect(findSuburb(list(5, 6), { latitude: 0.5, longitude: 2.5 })).toBeUndefined()
  })
  it('finds a suburb that has separate parts', () => {
    const { suburbs, ...rest } = list(5, 6)
    const parts = { name: 'BOTH', alerts: 5, polygons: suburbs.flatMap(({ polygons }) => polygons) }
    const merged = { ...rest, suburbs: [parts] }
    expect(findSuburb(merged, { latitude: 0.5, longitude: 1.5 })?.name).toBe('BOTH')
  })
})

describe('findWaterAlerts', () => {
  it('tidies an alert whose map has the place in it', async () => {
    expect(await find([alert()])).toEqual([
      {
        id: 1,
        title: 'Unplanned Maintenance - Burst pipe',
        location: 'Main Road',
        isPlanned: false,
        start: '2026-12-22T14:30:00.000Z',
        expectedEnd: '2026-12-22T20:30:00.000Z',
        coversPlace: true,
      },
    ])
  })
  it('puts alerts that cover the place before others in the suburb', async () => {
    const nearby = { area: 'HOUT BAY ', location: null, geospatial_footprint: null }
    const found = await find([alert(nearby)], [alert({ Id: 2, planned: true })])
    expect(found).toMatchObject([
      { id: 2, isPlanned: true, coversPlace: true },
      { id: 1, location: '', coversPlace: false },
    ])
  })
  it.each([
    [`POLYGON (${AROUND}, ${HOLE})`, 0],
    [`POLYGON (${AWAY})`, 0],
    [`MULTIPOLYGON ((${AWAY}), (${AROUND}))`, 1],
    [`MULTIPOLYGON ((${AROUND}, ${HOLE}), (${AWAY}))`, 0],
  ])('reads the map area %s', async (geospatial_footprint, count) => {
    expect(await find([alert({ geospatial_footprint })])).toHaveLength(count)
  })
  it('accepts an alert without an end time', async () => {
    const [found] = await find([alert({ forecast_end_timestamp: null })])
    expect(found?.expectedEnd).toBeNull()
  })
  it.each([
    { status: 'Closed' },
    { status: 'Issue Resolved' },
    { status: 'Draft' },
    { service_area: 'Electricity' },
    { title: 'Broken Sewer' },
  ])('leaves out %j', async (changes) => {
    expect(await find([alert(changes)])).toEqual([])
  })
  it('fails when the feed does', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 403 }))
    await expect(findWaterAlerts(place, 'HOUT BAY')).rejects.toThrow('not available')
  })
  it('explains when the feed cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(findWaterAlerts(place, 'HOUT BAY')).rejects.toThrow('Could not reach')
  })
  it('passes on that a search was cancelled', async () => {
    const cancelled = new DOMException('Cancelled', 'AbortError')
    fetchMock.mockRejectedValue(cancelled)
    const search = findWaterAlerts(place, 'HOUT BAY', AbortSignal.abort())
    await expect(search).rejects.toBe(cancelled)
  })
})

describe('typicalCount', () => {
  it('takes the middle count of suburbs with alerts', () => {
    expect(typicalCount(list(0, 0, 0, 100, 2, 10))).toBe(10)
    expect(typicalCount(list(0))).toBe(0)
  })
})
