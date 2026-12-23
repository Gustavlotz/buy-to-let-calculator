import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findMunicipality, type Place, type Polygon } from '../shared'
import { loadWaterList } from '../water'
import { findDevelopments } from './developments'

vi.mock(import('../shared'), async (original) => ({
  ...(await original()),
  findMunicipality: vi.fn<typeof findMunicipality>(),
}))
vi.mock(import('../water'), async (original) => ({
  ...(await original()),
  loadWaterList: vi.fn<typeof loadWaterList>(),
}))
const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)

const place: Place = { placeId: 'home', address: '', latitude: -34, longitude: 18.5 }
/** A square of about 2 km, whose west side is at the given longitude. */
const square = (west: number): Polygon => [
  [
    [west, -34.01],
    [west + 0.02, -34.01],
    [west + 0.02, -33.99],
    [west, -33.99],
  ],
]
const plan = (changes: object = {}) => ({
  Case_Title: 'ERF 00000299 MANDALAY',
  Suburb: "D'URBAN",
  Secondary_Category__: 'Block of Flats',
  Building_Work_Descri: 'Other',
  Type_of_Work_Description: 'FLATS - BLOCK 1',
  Number_of_Units: 12,
  Area_of_New_Work: 900,
  Approval_Date: Date.parse('2026-06-08T22:00:00Z'),
  Commencement_Date: null,
  RDP___LCH_Indicator: null,
  ...changes,
})
const inCity = (code: string) => {
  vi.mocked(findMunicipality).mockResolvedValue({ code, district: code })
}
const answer = (...rows: object[]) => {
  fetchMock.mockImplementation((url) =>
    Promise.resolve(
      Response.json(
        (url as string).includes('/query?')
          ? { features: rows.map((attributes) => ({ attributes })) }
          : { editingInfo: { dataLastEditDate: Date.parse('2026-09-01T15:00:00Z') } },
      ),
    ),
  )
}
const sentQuery = () => {
  const urls = fetchMock.mock.calls.map(([url]) => new URL(url as string))
  return urls.find(({ pathname }) => pathname.endsWith('/query'))!.searchParams
}

describe('findDevelopments', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-23T10:00:00Z'), toFake: ['Date'] })
    fetchMock.mockReset()
    vi.mocked(loadWaterList).mockResolvedValue({
      version: 1,
      checkedOn: '',
      suburbs: [
        { name: "D'URBAN", alerts: 0, polygons: [square(18.49)] },
        { name: 'NEXT DOOR', alerts: 0, polygons: [square(18.51)] },
        { name: 'FAR AWAY', alerts: 0, polygons: [square(18.6)] },
      ],
    })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('has no source for other municipalities, or outside the country', async () => {
    inCity('TSH')
    expect(await findDevelopments(place)).toBeNull()
    vi.mocked(findMunicipality).mockResolvedValue(null)
    expect(await findDevelopments(place)).toBeNull()
  })

  describe('in Cape Town', () => {
    beforeEach(() => {
      inCity('CPT')
    })
    it('asks for the suburb and those within 1 km', async () => {
      answer()
      const found = await findDevelopments(place)
      expect(found).toMatchObject({
        area: "D'URBAN and 1 suburb within 1 km",
        planned: [],
        building: [],
        updatedOn: '2026-09-01',
      })
      expect(sentQuery().get('where')).toContain("Suburb IN ('D''URBAN','NEXT DOOR')")
      expect(sentQuery().get('where')).toContain("Approval_Date >= DATE '2021-12-23'")
    })
    it('adds up the plans on one erf, with the largest first', async () => {
      const house = {
        Case_Title: 'ERF 7 X',
        Secondary_Category__: 'Town House',
        Number_of_Units: 1,
      }
      answer(plan(house), plan(), plan({ Approval_Date: Date.parse('2026-06-09T22:00:00Z') }))
      const found = await findDevelopments(place)
      expect(found?.planned).toMatchObject([
        { name: "ERF 299 MANDALAY, D'URBAN", homes: 24, flats: 24, date: '2026-06-10' },
        { name: "ERF 7 X, D'URBAN", homes: 1, flats: 0, date: '2026-06-09' },
      ])
    })
    it('tells planned from being built, and leaves out old plans', async () => {
      const old = Date.parse('2023-01-01T00:00:00Z')
      answer(
        plan({ Case_Title: 'planned' }),
        plan({ Case_Title: 'old', Approval_Date: old }),
        plan({ Case_Title: 'time', Approval_Date: old, Commencement_Date: '6/3/2026 12:00:00 AM' }),
        plan({ Case_Title: 'day', Commencement_Date: '05/29/2025' }),
        plan({ Case_Title: 'long ago', Commencement_Date: '05/29/2023' }),
        plan({ Case_Title: 'unreadable', Commencement_Date: 'soon' }),
      )
      const found = await findDevelopments(place)
      expect(found?.planned.map(({ name }) => name)).toEqual(["planned, D'URBAN"])
      expect(found?.building?.map(({ name, date }) => [name, date])).toEqual([
        ["time, D'URBAN", '2026-06-03'],
        ["day, D'URBAN", '2025-05-29'],
      ])
    })
    it('leaves out a count of homes that cannot fit the building', async () => {
      const wrong = { Number_of_Units: 1008, Area_of_New_Work: 800 }
      answer(
        plan(wrong),
        plan(),
        plan({ ...wrong, Case_Title: 'only wrong' }),
        plan({ Case_Title: 'no size', Area_of_New_Work: 0 }),
      )
      expect((await findDevelopments(place))?.planned).toMatchObject([
        { name: "ERF 299 MANDALAY, D'URBAN", homes: 12, flats: 12 },
        { name: "no size, D'URBAN", homes: 12 },
        { name: "only wrong, D'URBAN", homes: null, flats: 0 },
      ])
    })
    it('estimates the completion of two or more homes', async () => {
      answer(
        plan({ Case_Title: 'planned' }),
        plan({ Case_Title: 'building', Commencement_Date: '05/29/2026' }),
        plan({ Case_Title: 'one house', Number_of_Units: 1 }),
      )
      const found = await findDevelopments(place)
      expect(found?.planned).toMatchObject([
        { stage: 'approved', expected: { from: '2027-02-09', to: '2028-06-09' } },
        { stage: 'approved', expected: null },
      ])
      expect(found?.building).toMatchObject([
        { stage: 'started', expected: { from: '2026-11-29', to: '2027-11-29' } },
      ])
    })
    it('leaves out subsidised housing', async () => {
      answer(plan({ RDP___LCH_Indicator: 'Yes' }), plan({ RDP___LCH_Indicator: 'No' }))
      expect((await findDevelopments(place))?.planned).toMatchObject([{ homes: 12 }])
    })
    it('fails when the location is in no suburb', async () => {
      await expect(findDevelopments({ ...place, longitude: 18.3 })).rejects.toThrow('not in')
    })
    it('reads every page', async () => {
      const page = (exceededTransferLimit: boolean) => ({
        features: [{ attributes: plan() }],
        exceededTransferLimit,
      })
      fetchMock.mockImplementation((url) =>
        Promise.resolve(Response.json(page((url as string).includes('resultOffset=0')))),
      )
      expect(await findDevelopments(place)).toMatchObject({
        planned: [{ homes: 24 }],
        updatedOn: null,
      })
    })
  })

  describe('in Johannesburg', () => {
    beforeEach(() => {
      inCity('JHB')
    })
    it('lists proposed townships, without homes or dates', async () => {
      answer({ OBJECTID: 5, TOWN_NAME_DESC: 'SUNNINGHILL EXT.157', TOWNSHIP_TYPE: 'RESIDENTIAL 3' })
      expect(await findDevelopments(place)).toMatchObject({
        planned: [{ name: 'SUNNINGHILL EXT.157', detail: 'zoned residential 3', homes: null }],
        building: null,
      })
      expect(sentQuery().get('geometry')).toBe('18.5,-34')
    })
    it('explains when the server fails', async () => {
      fetchMock.mockResolvedValue(Response.json({ error: { code: 400 } }))
      await expect(findDevelopments(place)).rejects.toThrow('did not answer')
      fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
      await expect(findDevelopments(place)).rejects.toThrow('Could not reach')
    })
  })
})
