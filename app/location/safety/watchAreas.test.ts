import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findWatchAreas } from './watchAreas'

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)
const place = { latitude: -33.87, longitude: 18.54 }

describe('findWatchAreas', () => {
  beforeEach(() => {
    fetchMock.mockReset()
  })

  it('reads the newest record of each area at the place', async () => {
    const edited = Date.UTC(2022, 5, 1)
    fetchMock.mockResolvedValue(
      Response.json({
        features: [
          { attributes: { NHW_Name: 'EDGEMEAD NHW', Status: 1, Date_Edited: edited } },
          { attributes: { NHW_Name: 'EDGEMEAD NHW', Status: 0, Date_Edited: Date.UTC(2019, 5) } },
          { attributes: { NHW_Name: 'OTHER NHW', Status: 0, Date_Edited: null } },
        ],
      }),
    )
    expect(await findWatchAreas(place)).toEqual([
      { name: 'OTHER NHW', isVerified: false, year: null },
      { name: 'EDGEMEAD NHW', isVerified: true, year: 2022 },
    ])
    expect(fetchMock.mock.calls[0]?.[0]).toContain('geometry=18.54%2C-33.87&')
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
