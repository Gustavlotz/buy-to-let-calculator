import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findNearby } from '../shared/googlePlaces'
import type { ListedRoute, ListedStop, TransportList } from './transportTypes'

vi.mock(import('../shared/googlePlaces'), async (original) => ({
  ...(await original()),
  findNearby: vi.fn<typeof findNearby>(),
}))

const place = { placeId: 'home', address: '', latitude: -33.9, longitude: 18.4 }
const KM = 1 / 111.195
const stop = (
  name: string,
  kind: ListedStop['kind'],
  kmSouth: number,
  more: Partial<ListedStop> = {},
): ListedStop => ({
  name,
  kind,
  source: 'osm',
  latitude: place.latitude - kmSouth * KM,
  longitude: place.longitude,
  ...more,
})
/** Runs east to west, the given distance south of the place. */
const route = (name: string, kmSouth: number, kind: ListedRoute['kind'] = 'taxi'): ListedRoute => {
  const latitude = place.latitude - kmSouth * KM
  return {
    name,
    kind,
    source: 'capeTown',
    paths: [
      [
        [18.3, latitude],
        [18.5, latitude],
      ],
    ],
  }
}
const answer = (stops: ListedStop[], routes: ListedRoute[] = [], missing: string[] = []) => {
  const list: TransportList = {
    version: 1,
    licence: '',
    parts: { capeTown: { checkedOn: '', stops, routes } },
    missing,
  }
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json(list)))
}

/** A fresh copy, because the module remembers what it has loaded. */
const load = () => {
  vi.resetModules()
  return import('./transportSearch')
}
const search = async () => (await load()).findTransport(place)

beforeEach(() => {
  vi.mocked(findNearby).mockReset()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('findTransport', () => {
  it('groups stops by kind, each within its own distance and nearest first', async () => {
    answer([
      stop('Far', 'train', 9),
      stop('Near', 'train', 1),
      stop('Too far', 'train', 11),
      stop('Bus', 'bus', 1.9),
      stop('Too far', 'bus', 2.1),
      stop('Rank', 'taxi', 4.9),
      stop('Too far', 'taxi', 5.1),
      stop('N2', 'junction', 9),
    ])
    const { groups } = await search()
    expect(groups.map(({ title, items }) => [title, items.map(({ name }) => name)])).toEqual([
      ['Train stations', ['Near', 'Far']],
      ['Bus stops', ['Bus']],
      ['Minibus taxi ranks', ['Rank']],
      ['Motorway junctions', ['N2']],
    ])
  })
  it('gives at most 20 in a group', async () => {
    answer(Array.from({ length: 25 }, (_, index) => stop(`Stop ${index}`, 'bus', index / 20)))
    const { groups } = await search()
    expect(groups[1]?.items).toHaveLength(20)
  })
  it('says where a stop comes from and when it was surveyed', async () => {
    answer([
      stop('A', 'taxi', 1, { source: 'capeTown', about: '2 destinations', year: 2024 }),
      stop('B', 'taxi', 2),
    ])
    const { groups } = await search()
    const [a, b] = groups[2]?.items ?? []
    expect(a?.about).toBe('2 destinations (City of Cape Town, 2024)')
    expect(b?.about).toBe('OpenStreetMap')
    expect(new URL(a?.url ?? '').searchParams.get('query')).toMatch(/^-33\.9\d*,18\.4$/)
  })
  it('marks what was surveyed more than five years ago', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00Z') })
    answer([
      stop('Old', 'taxi', 1, { source: 'johannesburg', year: 2020 }),
      stop('Recent', 'taxi', 2, { source: 'capeTown', year: 2021 }),
      stop('Undated', 'taxi', 3),
    ])
    const { groups } = await search()
    expect(groups[2]?.items.map(({ isOldSurvey }) => isOldSurvey)).toEqual([true, false, false])
  })
  it('lists routes that pass close by, once for both directions', async () => {
    answer(
      [],
      [route('A – B', 0.4), route('B – A', 0.2), route('Far', 0.6), route('101', 0, 'bus')],
    )
    const { groups } = await search()
    const routes = groups.slice(4)
    expect(routes.map(({ title }) => title)).toEqual(['MyCiTi routes', 'Minibus taxi routes'])
    expect(routes[1]?.items).toHaveLength(1)
    expect(routes[1]?.items[0]?.distanceKm).toBeCloseTo(0.2, 2)
    expect(routes[1]?.items[0]?.url).toBeUndefined()
  })
  it('knows whether a city list covers the area', async () => {
    answer([stop('Map', 'taxi', 1), stop('City', 'taxi', 11, { source: 'capeTown' })])
    expect(await search()).toMatchObject({ hasCityRanks: false, isPartial: false })
    answer([stop('City', 'taxi', 9, { source: 'capeTown' })], [], ['osmRanks'])
    expect(await search()).toMatchObject({ hasCityRanks: true, isPartial: true })
  })
})

describe('a list that is not complete', () => {
  it('does not claim that nothing is there', async () => {
    answer([stop('Rank', 'taxi', 1)], [], ['osmRanks', 'osmJunctions'])
    const { groups } = await search()
    expect(groups.map(({ title }) => title)).toEqual([
      'Train stations',
      'Bus stops',
      'Minibus taxi ranks',
    ])
  })
})

describe('removeDuplicates', () => {
  const names = async (...stops: ListedStop[]) => {
    const { removeDuplicates } = await load()
    return removeDuplicates(stops).map(({ name }) => name)
  }
  const city = stop('City', 'bus', 0, { source: 'capeTown' })

  it('drops the same place on OpenStreetMap, whatever it is called there', async () => {
    expect(await names(stop('Map', 'bus', 0.09), city)).toEqual(['City'])
    expect(await names(stop('Map', 'bus', 0.11), city)).toEqual(['City', 'Map'])
  })
  it('within one list, drops only the same name', async () => {
    const stops = [stop('A', 'bus', 0), stop('A', 'bus', 0.05), stop('B', 'bus', 0.05)]
    expect(await names(...stops)).toEqual(['A', 'B'])
  })
  it('keeps the newest survey of a place', async () => {
    const { removeDuplicates } = await load()
    const surveyed = (year: number) =>
      stop('Metro Mall', 'taxi', 0, { source: 'johannesburg', year })
    expect(removeDuplicates([surveyed(2012), surveyed(2025)])).toEqual([surveyed(2025)])
  })
  it('keeps a different kind of stop, and a Gautrain station beside a Metrorail one', async () => {
    expect(await names(city, stop('Rank', 'taxi', 0))).toEqual(['City', 'Rank'])
    const metrorail = stop('Park', 'train', 0, { source: 'ekurhuleni' })
    const gautrain = stop('Park', 'train', 0.1, { about: 'Gautrain' })
    expect(await names(metrorail, gautrain)).toEqual(['Park', 'Park'])
  })
  it('joins a taxi rank that is named after a Gautrain station', async () => {
    const rank = stop('Sandton', 'taxi', 0, { source: 'johannesburg' })
    expect(await names(rank, stop('Sandton (Gautrain)', 'taxi', 0.1))).toEqual(['Sandton'])
  })
})

describe('distanceToRoute', () => {
  it.each([
    [
      'beside the line',
      [
        [18.3, -33.91],
        [18.5, -33.91],
      ],
      1.112,
    ],
    [
      'past its end',
      [
        [18.4, -33.92],
        [18.4, -33.95],
      ],
      2.224,
    ],
    ['a single point', [[18.4, -33.91]], 1.112],
  ] as [string, [number, number][], number][])('measures %s', async (_case, path, km) => {
    const { distanceToRoute } = await load()
    expect(distanceToRoute(place, { paths: [path] })).toBeCloseTo(km, 2)
  })
  it('does not join separate lines', async () => {
    const { distanceToRoute } = await load()
    const paths: [number, number][][] = [[[18.3, -33.9]], [[18.5, -33.9]]]
    expect(distanceToRoute(place, { paths })).toBeGreaterThan(9)
  })
})

describe('findBusStops', () => {
  it('asks Google once for each place', async () => {
    vi.mocked(findNearby).mockResolvedValue([])
    const { findBusStops } = await load()
    const group = await findBusStops('key', place)
    expect(group).toMatchObject({ title: 'Bus stops', isFromGoogle: true })
    await findBusStops('key', place)
    expect(findNearby).toHaveBeenCalledTimes(1)
    expect(vi.mocked(findNearby).mock.calls[0]?.slice(0, 3)).toEqual([
      'key',
      place,
      {
        includedTypes: ['bus_station', 'bus_stop'],
        rankPreference: 'DISTANCE',
        radiusKm: 2,
        limit: 10,
      },
    ])
  })
})
