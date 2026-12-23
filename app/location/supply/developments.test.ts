import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findMunicipality, type Place, type Polygon } from '../shared'
import { loadWaterList } from '../water'
import { findDevelopments } from './developments'
import { findJohannesburgPlans } from './johannesburgPlans'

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
const answerBy = (rowsFor: (url: URL) => object[]) => {
  fetchMock.mockImplementation((url) => {
    const features = rowsFor(new URL(url as string)).map((attributes) => ({ attributes }))
    return Promise.resolve(Response.json({ features }))
  })
}
const sentQuery = (path = '') => {
  const urls = fetchMock.mock.calls.map(([url]) => new URL(url as string))
  return urls.find(({ pathname }) => pathname.includes(path) && pathname.endsWith('/query'))!
    .searchParams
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
    it('lists the homes finished in the last 2 years', async () => {
      answer(
        plan({ Case_Title: 'new', Completion_Date: '8/6/2026 12:00:00 AM' }),
        plan({ Case_Title: 'old', Completion_Date: '05/29/2024' }),
      )
      const found = await findDevelopments(place)
      expect(found?.finished).toMatchObject([
        { name: "new, D'URBAN", homes: 12, stage: 'finished', date: '2026-08-06', expected: null },
      ])
      const wheres = fetchMock.mock.calls.map(([url]) =>
        new URL(url as string).searchParams.get('where'),
      )
      expect(wheres).toContainEqual(expect.stringContaining("Completion_Date LIKE '%/2024%'"))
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
    const APPROVED = 'Approved (Building plans are approved)'
    const status = (name: string, day: string, changes: object = {}) => ({
      APPLICATION_REFERENCE: '2025/01/1',
      STAND_NO: '34',
      TOWNSHIP_NAME: 'BEVERLEY',
      BUILDING_AREA: 2000,
      APPLICATION_STATUS: name,
      STATUS_DATE: Date.parse(day),
      ...changes,
    })
    const township = (name: string) => ({
      OBJECTID: 5,
      TOWN_NAME_DESC: name,
      TOWNSHIP_TYPE: 'RESIDENTIAL 3',
    })
    const answerCity = (plans: object[], townships: object[] = []) => {
      answerBy((url) => {
        if (url.pathname.includes('/Property/')) return townships
        if (url.searchParams.has('groupByFieldsForStatistics')) return plans
        return [{ STATUS_DATE: Date.parse('2025-09-16') }]
      })
    }
    beforeEach(() => {
      inCity('JHB')
    })
    it('lists proposed townships, without homes or dates', async () => {
      answerCity([], [township('SUNNINGHILL EXT.157')])
      expect(await findDevelopments(place)).toMatchObject({
        planned: [{ name: 'SUNNINGHILL EXT.157', detail: 'zoned residential 3', homes: null }],
        building: null,
        caveat: expect.stringContaining('is from 16 Sept 2025') as string,
      })
    })
    it('asks both maps for what is within 2 km', async () => {
      answerCity([])
      await findDevelopments(place)
      const plans = sentQuery('/TAS_BAS/')
      expect(plans.get('where')).toBe(
        "PLAN_TYPE = 'New Building' AND BUILDING_CATEGORY = 'RESIDENTIAL' AND BUILDING_AREA >= 1000 AND DATE_RECEIVED >= DATE '2021-12-23' AND (USE_ZONE IS NULL OR USE_ZONE NOT IN ('ZRES01','ZAGR01'))",
      )
      expect(plans.get('groupByFieldsForStatistics')).toContain('APPLICATION_STATUS')
      for (const query of [plans, sentQuery('/Property/')]) {
        expect(query.get('geometry')).toBe('18.5,-34')
        expect(query.get('distance')).toBe('2000')
      }
    })
    it('still lists the developments when the newest date is missing', async () => {
      answerBy((url) => {
        if (url.pathname.includes('/Property/')) return [township('SUNNINGHILL')]
        if (url.searchParams.has('groupByFieldsForStatistics')) return []
        throw new TypeError('Failed to fetch')
      })
      const found = await findDevelopments(place)
      expect(found?.planned).toHaveLength(1)
      expect(found?.caveat).toMatch(/^Building plans/)
    })
    it('stops when there are too many grouped plans to read', async () => {
      fetchMock.mockImplementation(() =>
        Promise.resolve(
          Response.json({ features: [{ attributes: {} }], exceededTransferLimit: true }),
        ),
      )
      await expect(findJohannesburgPlans(place, 2)).rejects.toThrow('too many results')
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    it('shows the last stage of each plan, also when two have the same date', async () => {
      const other = { APPLICATION_REFERENCE: '2025/01/2', STAND_NO: '35', BUILDING_AREA: 1500 }
      answerCity([
        status(APPROVED, '2025-05-01'),
        status('Submitted', '2025-05-01'),
        status('Submitted', '2025-02-01', other),
        status('Not approved', '2025-03-01', other),
      ])
      expect((await findDevelopments(place))?.planned).toMatchObject([
        { name: 'BEVERLEY stand 34', stage: 'plans approved', date: '2025-05-01', expected: null },
        { name: 'BEVERLEY stand 35', stage: 'plans not approved yet, last decision' },
      ])
    })
    it('leaves out plans that ended or are old', async () => {
      const other = (id: string) => ({ APPLICATION_REFERENCE: id })
      answerCity([
        status(APPROVED, '2025-05-01'),
        status('Final Inspection', '2025-04-01'),
        status('Cancelled', '2025-04-01', other('b')),
        status(APPROVED, '2023-01-01', other('c')),
      ])
      expect((await findDevelopments(place))?.planned).toEqual([])
    })
    it('adds up the plans on a stand, and names a township only once', async () => {
      const code = { STAND_NO: 'RE/T0IQ0679156' }
      answerCity(
        [
          status(APPROVED, '2025-05-01', code),
          status(APPROVED, '2025-06-01', { ...code, APPLICATION_REFERENCE: 'b' }),
        ],
        [township('BEVERLEY')],
      )
      expect((await findDevelopments(place))?.planned).toMatchObject([
        { name: 'BEVERLEY', detail: '4\u00a0000 m² of building in 2 plans', date: '2025-06-01' },
      ])
    })
    it('explains when the server fails', async () => {
      fetchMock.mockImplementation(() => Promise.resolve(Response.json({ error: { code: 400 } })))
      await expect(findDevelopments(place)).rejects.toThrow('did not answer')
      fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
      await expect(findDevelopments(place)).rejects.toThrow('Could not reach')
    })
  })

  describe('in Ekurhuleni', () => {
    const township = (name: string, day: string, use: string | null = null) => ({
      TOWNSHIP: name,
      PRIME_USE: use,
      MODIFY_DATE: Date.parse(day),
    })
    beforeEach(() => {
      inCity('EKU')
    })
    it('lists proposed townships with their stands, the largest first', async () => {
      answerBy((url) =>
        url.pathname.includes('/MapServer/3/')
          ? [
              { TOWNSHIP: 'BIG', STANDS: 1200 },
              { TOWNSHIP: "D'OR", STANDS: 1 },
            ]
          : [
              township("D'OR", '2024-01-01', 'UNKNOWN'),
              township('NO STANDS', '2025-01-01'),
              township('BIG', '2025-02-01', 'RESIDENTIAL'),
              township("D'OR", '2026-01-01', 'UNKNOWN'),
            ],
      )
      const found = await findDevelopments(place)
      expect(found?.planned.map(({ name, detail, date }) => [name, detail, date])).toEqual([
        ['BIG', 'residential, 1\u00a0200 stands', '2025-02-01'],
        ["D'OR", '1 stand', '2026-01-01'],
        ['NO STANDS', '', '2025-01-01'],
      ])
      expect(sentQuery('/MapServer/3/').get('where')).toContain("'D''OR'")
      const townships = sentQuery('/MapServer/6/')
      expect(townships.get('geometry')).toBe('18.5,-34')
      expect(townships.get('where')).toBe(
        "MODIFY_DATE >= DATE '2021-12-23' AND (PRIME_USE IS NULL OR PRIME_USE NOT IN ('INDUSTRIAL','COMMERCIAL','AGRICULTURAL','AGRICULTURE'))",
      )
    })
    it('does not ask for stands when there are no townships', async () => {
      answer()
      expect(await findDevelopments(place)).toMatchObject({ planned: [], building: null })
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
  })
})
