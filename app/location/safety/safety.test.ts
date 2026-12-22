import { describe, expect, it, vi } from 'vitest'
import { findNearbyOnce } from '../shared'
import { CRIMES, type CrimeStation } from './crimeTypes'
import {
  crimeChange,
  crimeTrends,
  findPoliceStations,
  nearestStations,
  newStationsNear,
} from './safety'

vi.mock(import('../shared'), async (original) => ({
  ...(await original()),
  findNearbyOnce: vi.fn<typeof findNearbyOnce>(),
}))

const place = { placeId: 'home', address: '1 Main Rd', latitude: -33.9, longitude: 18.4 }
const station = (name: string, latitude: number | null, counts: (number | null)[] = []) =>
  ({
    name,
    district: '',
    population: 2000,
    position: latitude === null ? null : { latitude, longitude: 18.4 },
    counts: Object.fromEntries(CRIMES.map(({ key }) => [key, counts])),
  }) as CrimeStation

describe('findPoliceStations', () => {
  it('asks Google for the nearest and marks them as its results', async () => {
    vi.mocked(findNearbyOnce).mockResolvedValue([])
    expect(await findPoliceStations('key', place)).toMatchObject({ isFromGoogle: true, items: [] })
    expect(vi.mocked(findNearbyOnce).mock.calls[0]?.[2]).toMatchObject({
      includedPrimaryTypes: ['police'],
      rankPreference: 'DISTANCE',
    })
  })
})

describe('newStationsNear', () => {
  it('gives nearby stations whose figures start later than the list', () => {
    const chosen = station('Chosen', -33.9, [null, 5])
    const stations = [
      chosen,
      station('New', -33.95, [null, 5]),
      station('Old', -33.95, [0, 5]),
      station('Never', -33.95, [null, null]),
      station('Far', -34.2, [null, 5]),
      station('Unknown', null, [null, 5]),
    ]
    const list = { version: 1, checkedOn: '', years: [2024, 2025], stations }
    expect(newStationsNear(list, chosen)).toEqual([{ name: 'New', year: 2025 }])
    expect(newStationsNear(list, station('Unknown', null))).toEqual([])
  })
})

describe('nearestStations', () => {
  it('gives the five closest that have coordinates', () => {
    const far = [6, 5, 4, 3, 2, 1].map((n) => station(String(n), -33.9 - n / 10))
    const names = nearestStations([station('Unknown', null), ...far], place).map((s) => s.name)
    expect(names).toEqual(['1', '2', '3', '4', '5'])
  })
})

describe('crimeTrends', () => {
  it('finds figures by year, even when a year is missing', () => {
    const list = { version: 1, checkedOn: '', years: [2015, 2020, 2024, 2025], stations: [] }
    expect(crimeTrends(list, station('A', null, [40, 30, 20, 10]))[0]).toEqual({
      label: 'Home burglary',
      counts: [40, 30, 20, 10],
      tenYearsAgo: 40,
      fiveYearsAgo: 30,
      latest: 10,
      perThousand: 5,
    })
  })
  it('gives no rate for a small or unknown population', () => {
    const list = { version: 1, checkedOn: '', years: [2025], stations: [] }
    const rates = [1999, null].map(
      (population) =>
        crimeTrends(list, { ...station('A', null, [10]), population })[0]?.perThousand,
    )
    expect(rates).toEqual([null, null])
  })
  it('has no older figures in a short list', () => {
    const list = { version: 1, checkedOn: '', years: [2025], stations: [] }
    expect(crimeTrends(list, station('A', null, [10]))[0]).toMatchObject({
      tenYearsAgo: null,
      fiveYearsAgo: null,
      latest: 10,
    })
  })
})

describe('crimeChange', () => {
  it('gives a fraction only when there are enough cases', () => {
    expect(crimeChange(20, 30)).toEqual({ fraction: 0.5 })
    expect(crimeChange(19, 30)).toEqual({ cases: 11 })
    expect(crimeChange(0, 3)).toEqual({ cases: 3 })
  })
  it('is unknown without both figures', () => {
    expect(crimeChange(null, 3)).toBeNull()
    expect(crimeChange(3, null)).toBeNull()
  })
})
