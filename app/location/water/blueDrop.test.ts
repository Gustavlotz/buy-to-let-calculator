import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findBlueDrop, readBlueDrop } from './blueDrop'
import { BLUE_DROP_SCORES } from './blueDropScores'

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)
const place = { latitude: -33.93, longitude: 18.86 }

describe('BLUE_DROP_SCORES', () => {
  it('has every authority once, with percentages', () => {
    const rows = Object.values(BLUE_DROP_SCORES).filter((row) => row !== undefined)
    expect(new Set(rows.map(([name]) => name)).size).toBe(144)
    const figures = rows.flat().filter((value) => typeof value === 'number')
    expect(figures.every((figure) => figure > 0 && figure <= 100)).toBe(true)
  })
})

describe('readBlueDrop', () => {
  it.each([
    ['WC032', 'excellent', 'low'],
    // 94.95% is not yet excellent.
    ['WC044', 'good', 'low'],
    ['EC109', 'critical', 'medium'],
    ['MP305', 'poor', 'high'],
    ['FS205', 'critical', 'critical'],
  ])('names the categories of %s', (code, scoreLabel, riskLabel) => {
    expect(readBlueDrop(code, '')).toMatchObject({ scoreLabel, riskLabel })
  })
  it('prefers the municipality to its district', () => {
    expect(readBlueDrop('KZN252', 'DC25')?.authority).toBe('Newcastle')
    expect(readBlueDrop('KZN253', 'DC25')?.authority).toBe('Amajuba District')
    expect(readBlueDrop('XX1', 'XX')).toBeNull()
  })
})

describe('findBlueDrop', () => {
  beforeEach(() => {
    fetchMock.mockReset()
  })

  it('looks up the municipality at the place', async () => {
    const attributes = { CAT_B: 'WC024', DISTRICT: 'DC2' }
    fetchMock.mockResolvedValue(Response.json({ features: [{ attributes }] }))
    const { signal } = new AbortController()
    expect(await findBlueDrop(place, signal)).toEqual({
      authority: 'Stellenbosch',
      score: 69.9,
      scoreLabel: 'average',
      riskLabel: 'low',
      otherScore: 84.65,
    })
    const [url, options] = fetchMock.mock.calls[0] ?? []
    const { host, searchParams } = new URL(url as string)
    expect(host).toBe('services7.arcgis.com')
    expect(Object.fromEntries(searchParams)).toEqual({
      geometry: '18.86,-33.93',
      geometryType: 'esriGeometryPoint',
      inSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outFields: 'CAT_B,DISTRICT',
      returnGeometry: 'false',
      f: 'json',
    })
    expect(options?.signal).toBe(signal)
  })
  it('has no score outside South Africa', async () => {
    fetchMock.mockResolvedValue(Response.json({ features: [] }))
    expect(await findBlueDrop(place)).toBeNull()
  })
  it('fails when the server does', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: { code: 400 } }))
    await expect(findBlueDrop(place)).rejects.toThrow('did not answer')
    fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }))
    await expect(findBlueDrop(place)).rejects.toThrow('did not answer')
  })
  it('explains when the server cannot be reached, unless the search was cancelled', async () => {
    const error = new TypeError('Failed to fetch')
    fetchMock.mockRejectedValue(error)
    await expect(findBlueDrop(place)).rejects.toThrow('Could not reach')
    await expect(findBlueDrop(place, AbortSignal.abort())).rejects.toBe(error)
  })
})
