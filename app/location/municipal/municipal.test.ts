import { beforeEach, describe, expect, it, vi } from 'vitest'

const place = { latitude: -33.93, longitude: 18.86 }
const stellenbosch = { name: 'Stellenbosch', audits: [{ year: 2025, opinion: 'unqualified' }] }
const list = {
  year: 2025,
  updatedOn: '2026-12-08',
  typical: { electricityPct: 102, badSpendingPct: 15 },
  municipalities: { WC024: stellenbosch },
}
const fetchMock = vi.fn<typeof fetch>()

const answer = (saved: object, codes: string[] = []) => {
  const features = codes.map((code) => ({ attributes: { CAT_B: code, DISTRICT: 'DC2' } }))
  fetchMock.mockImplementation((url) =>
    Promise.resolve(Response.json(url === '/municipal-list.json' ? saved : { features })),
  )
}
const find = async (...codes: string[]) => {
  answer(list, codes)
  // A fresh copy, because the module remembers what it has loaded.
  vi.resetModules()
  const { findMunicipalServices } = await import('./municipal')
  return findMunicipalServices(place)
}

describe('findMunicipalServices', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  it("finds the figures of the place's municipality", async () => {
    expect(await find('WC024')).toEqual({
      year: 2025,
      updatedOn: '2026-12-08',
      typical: list.typical,
      figures: stellenbosch,
    })
  })
  it('has no figures for an unknown municipality or outside South Africa', async () => {
    expect((await find('XX1')).figures).toBeNull()
    expect((await find()).figures).toBeNull()
  })
  it('rejects an old list without a date, and loads it again', async () => {
    const { updatedOn, ...old } = list
    answer(old)
    vi.resetModules()
    const { findMunicipalServices } = await import('./municipal')
    await expect(findMunicipalServices(place)).rejects.toThrow('municipal figures is not available')
    answer(list)
    expect((await findMunicipalServices(place)).updatedOn).toBe(updatedOn)
  })
})
