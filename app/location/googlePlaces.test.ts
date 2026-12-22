import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPlace, mapsUrl, suggestPlaces } from './googlePlaces'

const fetchMock = vi.fn<typeof fetch>()
const answer = (body: unknown, status = 200) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('Google Places', () => {
  it('suggests South African places', async () => {
    answer({
      suggestions: [
        {
          placePrediction: {
            placeId: 'a',
            text: { text: '1 Main Road, Cape Town' },
            structuredFormat: {
              mainText: { text: '1 Main Road' },
              secondaryText: { text: 'Cape Town' },
            },
          },
        },
        { placePrediction: { placeId: 'b', text: { text: 'Sea Point' } } },
        { queryPrediction: {} },
      ],
    })
    expect(await suggestPlaces('test-key', 'main', 'token')).toEqual([
      { placeId: 'a', title: '1 Main Road', detail: 'Cape Town' },
      { placeId: 'b', title: 'Sea Point', detail: '' },
    ])
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('https://places.googleapis.com/v1/places:autocomplete')
    expect(init?.headers).toMatchObject({ 'X-Goog-Api-Key': 'test-key' })
    expect(JSON.parse(init?.body as string)).toMatchObject({
      input: 'main',
      sessionToken: 'token',
      includedRegionCodes: ['za'],
    })
  })
  it('gives an empty list when nothing matches', async () => {
    answer({})
    expect(await suggestPlaces('test-key', 'zzzz', 'token')).toEqual([])
  })
  it('fetches the address and coordinates, ending the session', async () => {
    answer({
      id: 'a',
      formattedAddress: '1 Main Rd, Cape Town',
      location: { latitude: -33.9, longitude: 18.4 },
    })
    const place = await getPlace('test-key', 'a', 'token')
    expect(place).toEqual({
      placeId: 'a',
      address: '1 Main Rd, Cape Town',
      latitude: -33.9,
      longitude: 18.4,
    })
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toContain('/v1/places/a?')
    expect(url).toContain('sessionToken=token')
    expect(init?.headers).toHaveProperty('X-Goog-FieldMask', 'id,formattedAddress,location')
    expect(mapsUrl(place)).toContain('query_place_id=a')
  })
  it("passes on Google's reason for a failure", async () => {
    answer({ error: { message: 'API key not valid.' } }, 400)
    await expect(getPlace('test-key', 'a')).rejects.toThrow('API key not valid.')
  })
})
