import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findSatelliteViews, satelliteMapUrl } from './satellite'

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)

const place = { latitude: -34, longitude: 18.5 }
const square = (west: number, east: number) => [
  [
    [west, -35],
    [east, -35],
    [east, -33],
    [west, -33],
    [west, -35],
  ],
]
const photo = (id: string, day: string, changes: object = {}) => ({
  id,
  geometry: { type: 'Polygon', coordinates: square(18, 19) },
  properties: { datetime: `${day}T08:22:49Z` },
  ...changes,
})
const CLEAR = [
  [96, 4],
  [4, 3],
]
const CLOUDY = [
  [50, 50],
  [5, 8],
]
/** `cloudy` has the photos with clouds over the place. */
function answer(recent: object[], older: object[], cloudy: string[] = []) {
  fetchMock.mockImplementation((url, options) => {
    const address = new URL(url as string)
    if (address.pathname.endsWith('/statistics')) {
      const histogram = cloudy.includes(address.searchParams.get('item') ?? '') ? CLOUDY : CLEAR
      return Promise.resolve(
        Response.json({ properties: { statistics: { SCL_b1: { histogram } } } }),
      )
    }
    const { datetime } = JSON.parse(options?.body as string) as { datetime: string }
    const features = datetime.includes('/2026-12-23') ? recent : older
    return Promise.resolve(Response.json({ features }))
  })
}

describe('satelliteMapUrl', () => {
  it("opens Google's satellite view at the place", () => {
    const { searchParams } = new URL(satelliteMapUrl(place))
    expect(searchParams.get('center')).toBe('-34,18.5')
    expect(searchParams.get('basemap')).toBe('satellite')
  })
})

describe('findSatelliteViews', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-23T10:00:00Z'), toFake: ['Date'] })
    fetchMock.mockReset()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('takes the newest photo and the one closest to a year ago', async () => {
    answer(
      [photo('new', '2026-12-15'), photo('newish', '2026-12-10')],
      [photo('jan', '2026-01-20'), photo('dec', '2025-12-20')],
    )
    const { latest, yearAgo } = await findSatelliteViews(place)
    expect(latest?.day).toBe('2026-12-15')
    expect(yearAgo?.day).toBe('2025-12-20')
    const url = new URL(latest?.url ?? '')
    expect(url.pathname).toMatch(
      /\/bbox\/18\.489\d+,-34\.008\d+,18\.510\d+,-33\.991\d+\/512x512\.png$/,
    )
    expect(url.searchParams.get('item')).toBe('new')
  })
  it('skips photos with clouds over the place', async () => {
    answer([photo('new', '2026-12-15'), photo('newish', '2026-12-10')], [], ['new'])
    expect(await findSatelliteViews(place)).toMatchObject({
      latest: { day: '2026-12-10' },
      yearAgo: null,
    })
  })
  it('counts photos of the same day once', async () => {
    const copies = ['a', 'b', 'c', 'd', 'e', 'f']
    answer(
      [...copies.map((id) => photo(id, '2026-12-15')), photo('older', '2026-12-10')],
      [],
      copies,
    )
    expect((await findSatelliteViews(place)).latest?.day).toBe('2026-12-10')
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })
  it('gives up after six cloudy days', async () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
    answer(
      ids.map((id, index) => photo(id, `2026-12-${20 - index}`)),
      [],
      ids.slice(0, 6),
    )
    expect((await findSatelliteViews(place)).latest).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(8)
  })
  it('skips photos that end near the place', async () => {
    const edge = { type: 'MultiPolygon', coordinates: [square(18, 18.505), square(17, 18)] }
    answer([photo('edge', '2026-12-15', { geometry: edge }), photo('whole', '2026-12-10')], [])
    expect((await findSatelliteViews(place)).latest?.day).toBe('2026-12-10')
  })
  it('explains what went wrong', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(findSatelliteViews(place)).rejects.toThrow('Could not reach the satellite photos')
    fetchMock.mockResolvedValue(new Response('', { status: 500 }))
    await expect(findSatelliteViews(place)).rejects.toThrow('photos are not available')
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        (url as string).includes('/statistics')
          ? new Response('', { status: 500 })
          : Response.json({ features: [photo('new', '2026-12-15')] }),
      ),
    )
    await expect(findSatelliteViews(place)).rejects.toThrow('could not be checked for clouds')
    fetchMock.mockImplementation((url) =>
      (url as string).includes('/statistics')
        ? Promise.reject(new TypeError('Failed to fetch'))
        : Promise.resolve(Response.json({ features: [photo('new', '2026-12-15')] })),
    )
    await expect(findSatelliteViews(place)).rejects.toThrow('Could not reach the satellite photos')
  })
  it('stops quietly when the search is cancelled', async () => {
    const cancelled = new DOMException('Stopped', 'AbortError')
    fetchMock.mockRejectedValue(cancelled)
    await expect(findSatelliteViews(place, AbortSignal.abort())).rejects.toBe(cancelled)
  })
})
