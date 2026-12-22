import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { directionsUrl, findTravelTime, nextTuesdayMorning } from './travelTimes'

const fetchMock = vi.fn<typeof fetch>()
const answer = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(Response.json(body, { status }))
const departure = new Date('2026-12-29T05:30:00Z')
const sentBody = (): unknown => JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('nextTuesdayMorning', () => {
  it.each([
    ['a Monday', '2026-12-21T12:00:00Z', '2026-12-22T05:30:00.000Z'],
    ['a Wednesday', '2026-12-23T12:00:00Z', '2026-12-29T05:30:00.000Z'],
    ['a Sunday', '2026-12-27T12:00:00Z', '2026-12-29T05:30:00.000Z'],
    ['early on a Tuesday', '2026-12-22T05:29:00Z', '2026-12-22T05:30:00.000Z'],
    ['a Tuesday at that time', '2026-12-22T05:30:00Z', '2026-12-29T05:30:00.000Z'],
  ])('works from %s', (_case, now, expected) => {
    expect(nextTuesdayMorning(new Date(now)).toISOString()).toBe(expected)
  })
})

describe('findTravelTime', () => {
  it('asks for a drive in traffic, and only once', async () => {
    answer({ routes: [{ duration: '1530s', legs: [{ steps: [{ travelMode: 'DRIVE' }] }] }] })
    const drive = () => findTravelTime('test-key', 'home', 'work', 'DRIVE', departure)
    expect(await drive()).toEqual({ minutes: 26, isWalk: false })
    expect(await drive()).toEqual({ minutes: 26, isWalk: false })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://routes.googleapis.com/directions/v2:computeRoutes')
    expect(init?.headers).toMatchObject({
      'X-Goog-Api-Key': 'test-key',
      'X-Goog-FieldMask': 'routes.duration,routes.legs.steps.travelMode',
    })
    expect(sentBody()).toEqual({
      origin: { placeId: 'home' },
      destination: { placeId: 'work' },
      travelMode: 'DRIVE',
      departureTime: '2026-12-29T05:30:00.000Z',
      routingPreference: 'TRAFFIC_AWARE',
    })
  })
  it('sends no routing preference for public transport, and spots a walk', async () => {
    const steps = [{ travelMode: 'WALK' }, { travelMode: 'WALK' }]
    answer({ routes: [{ duration: '600s', legs: [{ steps }] }] })
    const time = await findTravelTime('key', 'home', 'shop', 'TRANSIT', departure)
    expect(time).toEqual({ minutes: 10, isWalk: true })
    expect(sentBody()).not.toHaveProperty('routingPreference')
  })
  it('does not call a trip with a bus a walk', async () => {
    const steps = [{ travelMode: 'WALK' }, { travelMode: 'TRANSIT' }]
    answer({ routes: [{ duration: '600s', legs: [{ steps }] }] })
    const time = await findTravelTime('key', 'home', 'bus', 'TRANSIT', departure)
    expect(time?.isWalk).toBe(false)
  })
  it('remembers that there is no route', async () => {
    answer({})
    const search = () => findTravelTime('key', 'home', 'island', 'TRANSIT', departure)
    expect(await search()).toBeNull()
    expect(await search()).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
  it('passes on what Google says is wrong, and asks again the next time', async () => {
    answer({ error: { message: 'Routes API is not enabled' } }, 403)
    const search = () => findTravelTime('key', 'home', 'later', 'DRIVE', departure)
    await expect(search()).rejects.toThrow('Routes API is not enabled')
    answer({ routes: [{ duration: '60s' }] })
    expect(await search()).toEqual({ minutes: 1, isWalk: false })
  })
})

describe('directionsUrl', () => {
  it('names both ends and gives their place IDs', () => {
    const from = { placeId: 'home', address: '', latitude: -33.9, longitude: 18.4 }
    const url = new URL(directionsUrl(from, { placeId: 'work', name: 'Work' }))
    expect(Object.fromEntries(url.searchParams)).toEqual({
      api: '1',
      origin: '-33.9,18.4',
      origin_place_id: 'home',
      destination: 'Work',
      destination_place_id: 'work',
      travelmode: 'transit',
    })
  })
})
