import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findWatchAreas } from './watchAreas'

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)
const record = (NHW_Name: string, Status: number, year: number | null) => ({
  attributes: { NHW_Name, Status, Date_Edited: year === null ? null : Date.UTC(year, 5, 1) },
})
const place = { latitude: -33.87, longitude: 18.54 }

describe('findWatchAreas', () => {
  beforeEach(() => {
    fetchMock.mockReset()
  })

  it('reads the newest record of each area at the place', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        features: [
          record('EDGEMEAD NHW', 1, 2022),
          record('EDGEMEAD NHW', 1, 2019),
          record('OTHER NHW', 0, null),
          record('OTHER NHW', 0, 2018),
          record('OTHER NHW', 0, null),
        ],
      }),
    )
    expect(await findWatchAreas(place)).toEqual([
      { name: 'OTHER NHW', isVerified: false, year: 2018 },
      { name: 'EDGEMEAD NHW', isVerified: true, year: 2022 },
    ])
    expect(fetchMock.mock.calls[0]?.[0]).toContain('geometry=18.54%2C-33.87&')
  })
  it('keeps a verified record when a newer one is not verified', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        features: [record('WESTRIDGE NHW', 1, 2019), record('WESTRIDGE NHW', 0, 2022)],
      }),
    )
    expect(await findWatchAreas(place)).toEqual([
      { name: 'WESTRIDGE NHW', isVerified: true, year: 2019 },
    ])
  })
  it('leaves out test records, but not names that only start with the same letters', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        features: [
          record('Test 909 NHW', 1, 2022),
          record('Testing Structure', 0, 2019),
          record('Testa Road NHW', 1, 2020),
        ],
      }),
    )
    expect(await findWatchAreas(place)).toEqual([
      { name: 'Testa Road NHW', isVerified: true, year: 2020 },
    ])
  })
  it.each([
    [-26.2, 28],
    [-36, 20],
    [-32, 17],
    [-32, 28],
  ])('does not ask about a place outside the province: %s, %s', async (latitude, longitude) => {
    expect(await findWatchAreas({ latitude, longitude })).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it('fails when the server does', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ error: { code: 400 } }))
    await expect(findWatchAreas(place)).rejects.toThrow('did not answer')
    fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }))
    await expect(findWatchAreas(place)).rejects.toThrow('did not answer')
  })
})
