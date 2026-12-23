import { beforeEach, describe, expect, it, vi } from 'vitest'

const place = { latitude: -33.9, longitude: 18.4 }
const area = (jobs: number, kmSouth = 1) => ({
  jobs,
  latitude: place.latitude - kmSouth / 111.2,
  longitude: place.longitude,
})
const fetchList = vi.fn<typeof fetch>()

const metro = (unplacedShare: number, ...areas: ReturnType<typeof area>[]) => ({
  unplacedShare,
  areas,
})

const findIn = async (...metros: ReturnType<typeof metro>[]) => {
  fetchList.mockResolvedValue(Response.json({ year: 2024, metros }))
  // A fresh copy, because the module remembers what it has loaded.
  vi.resetModules()
  const { findJobs } = await import('./jobs')
  return findJobs(place)
}
const find = (...areas: ReturnType<typeof area>[]) => findIn(metro(0.111, ...areas))

describe('findJobs', () => {
  beforeEach(() => {
    fetchList.mockReset()
    vi.stubGlobal('fetch', fetchList)
  })

  it('adds up the jobs within 10 km', async () => {
    expect(await find(area(20_000), area(30_000, 9.9), area(70_000, 10.1))).toEqual({
      year: 2024,
      jobs: 50_000,
      unplacedShare: 0.111,
    })
    expect(fetchList).toHaveBeenCalledWith('/jobs-list.json')
  })
  it('tells no jobs from no figures', async () => {
    expect((await find(area(0))).jobs).toBe(0)
    expect(await find(area(200_000, 3.1))).toEqual({ year: 2024, jobs: null })
    expect(await find()).toEqual({ year: 2024, jobs: null })
    expect((await find(area(200_000, 2.9))).jobs).toBe(200_000)
  })
  it('rejects an old list without metros', async () => {
    fetchList.mockResolvedValue(Response.json({ year: 2024, areas: [area(10)] }))
    vi.resetModules()
    const { findJobs } = await import('./jobs')
    await expect(findJobs(place)).rejects.toThrow('list of jobs is not available')
  })
  it('counts jobs across metros, with the unplaced share of the nearest one', async () => {
    expect(await findIn(metro(0.2, area(10, 5)), metro(0.1, area(20, 2)))).toEqual({
      year: 2024,
      jobs: 30,
      unplacedShare: 0.1,
    })
  })
})
