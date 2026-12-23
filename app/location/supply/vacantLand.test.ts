import { beforeEach, describe, expect, it, vi } from 'vitest'
import { findMunicipality, type Place } from '../shared'
import { findVacantLand } from './vacantLand'

vi.mock(import('../shared'), async (original) => ({
  ...(await original()),
  findMunicipality: vi.fn<typeof findMunicipality>(),
}))
const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)

const place: Place = { placeId: 'home', address: '', latitude: -34, longitude: 18.5 }
const inCity = (code: string) => {
  vi.mocked(findMunicipality).mockResolvedValue({ code, district: code })
}
const answer = (...rows: object[]) => {
  const features = rows.map((attributes) => ({ attributes }))
  fetchMock.mockResolvedValue(Response.json({ features }))
}

describe('findVacantLand', () => {
  beforeEach(() => {
    fetchMock.mockReset()
  })

  it('has no source elsewhere', async () => {
    inCity('JHB')
    expect(await findVacantLand(place)).toBeNull()
    vi.mocked(findMunicipality).mockResolvedValue(null)
    expect(await findVacantLand(place)).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
  it("adds up Cape Town's areas by use, with the largest first", async () => {
    inCity('CPT')
    answer(
      { TYPE: 'Mixed Use', AREA_HCTR: 2 },
      { TYPE: 'Low Density Residential', AREA_HCTR: 5 },
      { TYPE: 'Mixed Use', AREA_HCTR: 4.5 },
      { TYPE: null, AREA_HCTR: null },
    )
    expect((await findVacantLand(place))?.groups).toEqual([
      { use: 'Mixed Use', count: 2, hectares: 6.5 },
      { use: 'Low Density Residential', count: 1, hectares: 5 },
      { use: 'Use not given', count: 1, hectares: 0 },
    ])
  })
  it("counts Ekurhuleni's vacant stands", async () => {
    inCity('EKU')
    answer({ STANDS: 293, AREA: 25_000 })
    expect((await findVacantLand(place))?.groups).toEqual([
      { use: 'Vacant stands', count: 293, hectares: 2.5 },
    ])
    const url = new URL(fetchMock.mock.calls[0]?.[0] as string)
    expect(url.searchParams.get('where')).toBe("LANDUSE = 'VACANT'")
  })
  it('has no groups when there are no vacant stands', async () => {
    inCity('EKU')
    answer({ STANDS: 0, AREA: null })
    expect((await findVacantLand(place))?.groups).toEqual([])
  })
})
