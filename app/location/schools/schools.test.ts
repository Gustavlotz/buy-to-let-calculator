import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findNearby } from '../shared/googlePlaces'
import type { ListedSchool } from './schools'

vi.mock(import('../shared/googlePlaces'), async (original) => ({
  ...(await original()),
  findNearby: vi.fn<typeof findNearby>(),
}))

const place = { placeId: 'home', address: '', latitude: -33.9, longitude: 18.4 }
const listed = (name: string, kmSouth: number, kind: ListedSchool['kind'] = 'primary') => ({
  id: name,
  name,
  town: 'Cape Town',
  kind,
  about: 'Public',
  latitude: place.latitude - kmSouth / 111.2,
  longitude: place.longitude,
})
const fetchList = vi.fn<typeof fetch>()
const answer = (...schools: ListedSchool[]) =>
  fetchList.mockImplementation(() =>
    Promise.resolve(Response.json({ listDate: '2026-01-16', schools })),
  )
const university = (name: string) => ({ placeId: name, name, url: '', distanceKm: 3 })

/** A fresh copy, because the module remembers what it has loaded. */
const load = () => {
  vi.resetModules()
  return import('./schools')
}

beforeEach(() => {
  fetchList.mockReset()
  vi.mocked(findNearby).mockReset()
  vi.stubGlobal('fetch', fetchList)
})

describe('findSchools', () => {
  it('groups schools within 10 km, nearest first', async () => {
    answer(
      listed('Far', 9),
      listed('Near', 1),
      listed('Too far', 11),
      listed('High', 2, 'high'),
      listed('Both', 3, 'combined'),
      listed('Special', 4, 'special'),
    )
    const { findSchools } = await load()
    const { listDate, groups } = await findSchools(place)
    expect(listDate).toBe('2026-01-16')
    expect(groups.map(({ items }) => items.map(({ name }) => name))).toEqual([
      ['Near', 'Far'],
      ['High'],
      ['Both'],
      ['Special'],
    ])
    const near = groups[0]?.items[0]
    expect(near?.distanceKm).toBeCloseTo(1, 1)
    expect(near?.about).toBe('Public')
    expect(new URL(near?.url ?? '').searchParams.get('query')).toBe('Near, Cape Town, South Africa')
  })
  it('gives at most 20 in a group', async () => {
    answer(...Array.from({ length: 25 }, (_, index) => listed(`School ${index}`, index / 10)))
    const { findSchools } = await load()
    const { groups } = await findSchools(place)
    expect(groups[0]?.items).toHaveLength(20)
  })
  it('loads the list once, but tries again after a failure', async () => {
    const { findSchools } = await load()
    fetchList.mockResolvedValue(new Response('', { status: 404 }))
    await expect(findSchools(place)).rejects.toThrow('not available')
    fetchList.mockResolvedValue(
      new Response('<html>', { headers: { 'Content-Type': 'text/html' } }),
    )
    await expect(findSchools(place)).rejects.toThrow('not available')
    answer()
    await findSchools(place)
    await findSchools(place)
    expect(fetchList).toHaveBeenCalledTimes(3)
  })
})

describe('findUniversities', () => {
  it('leaves out schools that Google calls universities, and searches once', async () => {
    answer(listed('Cornwall Hill College', 1, 'combined'))
    vi.mocked(findNearby).mockResolvedValue([university('Cornwall Hill college'), university('UP')])
    const { findUniversities } = await load()
    const group = await findUniversities('key', place)
    expect(group.items.map(({ name }) => name)).toEqual(['UP'])
    expect(group.title).toBe('Well-known universities (may be incomplete)')
    expect(await findUniversities('key', place)).toEqual(group)
    expect(findNearby).toHaveBeenCalledTimes(1)
  })
  it('works without the official list, and does not pay again once it arrives', async () => {
    fetchList.mockResolvedValue(new Response('', { status: 404 }))
    vi.mocked(findNearby).mockResolvedValue([university('UP')])
    const { findUniversities } = await load()
    expect(await findUniversities('key', place)).toMatchObject({ items: [{ name: 'UP' }] })
    answer(listed('UP', 1))
    expect(await findUniversities('key', place)).toMatchObject({ items: [] })
    expect(findNearby).toHaveBeenCalledTimes(1)
  })
})
