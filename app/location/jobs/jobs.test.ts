import { beforeEach, describe, expect, it, vi } from 'vitest'

const place = { latitude: -33.9, longitude: 18.4 }
const area = (jobs: number, kmSouth = 1) => ({
  jobs,
  latitude: place.latitude - kmSouth / 111.2,
  longitude: place.longitude,
})
const fetchList = vi.fn<typeof fetch>()

const find = async (...areas: ReturnType<typeof area>[]) => {
  fetchList.mockResolvedValue(Response.json({ year: 2024, areas }))
  // A fresh copy, because the module remembers what it has loaded.
  vi.resetModules()
  const { findJobs } = await import('./jobs')
  return findJobs(place)
}

describe('findJobs', () => {
  beforeEach(() => {
    fetchList.mockReset()
    vi.stubGlobal('fetch', fetchList)
  })

  it('adds up the jobs within 10 km', async () => {
    expect(await find(area(20_000), area(30_000, 9.9), area(70_000, 10.1))).toEqual({
      year: 2024,
      jobs: 50_000,
    })
    expect(fetchList).toHaveBeenCalledWith('/jobs-list.json')
  })
  it('tells no jobs from no figures', async () => {
    expect((await find(area(0))).jobs).toBe(0)
    expect((await find(area(200_000, 3.1))).jobs).toBeNull()
    expect((await find(area(200_000, 2.9))).jobs).toBe(200_000)
  })
})
