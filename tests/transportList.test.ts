import { describe, expect, it } from 'vitest'
import { PARTS, readAnswer, readFares, readOsm } from '../scripts/transportList.ts'

const point = { x: 18.4, y: -33.9 }
const at = { latitude: -33.9, longitude: 18.4 }
/** Reads one row the way the given download of a part does. */
const read = (part: string, index: number, attributes: object, geometry: object = point) =>
  PARTS[part]?.[index]?.read([{ attributes, geometry }])

describe('city lists', () => {
  it('joins the two platforms of a MyCiTi stop under one name', () => {
    expect(read('capeTown', 0, { STOP_NAME: 'Promenade 2', STOP_STS: 'Active' })).toEqual({
      stops: [{ name: 'Promenade', about: 'MyCiTi', kind: 'bus', source: 'capeTown', ...at }],
    })
  })
  it('leaves out stops and routes that are not running', () => {
    expect(read('capeTown', 0, { STOP_NAME: 'Old', STOP_STS: 'Not Active' })).toEqual({ stops: [] })
    expect(
      read('capeTown', 1, { RT_NAME: 'Old', RT_STS: 'Out of Service' }, { paths: [] }),
    ).toEqual({ routes: [] })
  })
  it('names routes and keeps their lines', () => {
    const paths = [[[18.4, -33.9]]]
    const bus = { RT_NMBR: '101', RT_NAME: 'Gardens - Civic Centre', RT_STS: 'Active' }
    expect(read('capeTown', 1, bus, { paths })).toMatchObject({
      routes: [{ name: '101 Gardens - Civic Centre', kind: 'bus', paths }],
    })
    expect(read('capeTown', 2, { ORGN: 'BELLVILLE', DSTN: 'SEA POINT ' }, { paths })).toMatchObject(
      {
        routes: [{ name: 'Bellville – Sea Point', kind: 'taxi' }],
      },
    )
  })
  it('leaves out routes without a name', () => {
    const unnamed = { ORGN: ' ', DSTN: null }
    expect(read('capeTown', 2, unnamed, { paths: [] })).toEqual({ routes: [] })
  })
  it('reads a Johannesburg rank with its survey year', () => {
    const rank = {
      Name_of_Fa: 'Dube Taxi Rank',
      Type_of_fa: 'Formal',
      Street_add: null,
      Date_of_su: Date.UTC(2011, 11, 22),
    }
    expect(read('johannesburg', 0, rank)).toMatchObject({
      stops: [{ name: 'Dube Taxi Rank', about: 'Formal', year: 2011, kind: 'taxi' }],
    })
  })
  it('keeps passenger stations and leaves out freight', () => {
    expect(read('ekurhuleni', 2, { PLACENAME: 'BOKSBURG', ENTITY: 'PRASA' })).toMatchObject({
      stops: [{ name: 'Boksburg', kind: 'train' }],
    })
    expect(read('ekurhuleni', 2, { PLACENAME: 'X', ENTITY: 'TRANSNET' })).toEqual({ stops: [] })
    expect(
      read('durban', 1, { RAILWAY_ST: 'AVOCA STATION', DATA_OF_V: '2004-07- 27' }),
    ).toMatchObject({ stops: [{ name: 'Avoca', year: 2004 }] })
  })
  it('never saves the contact people in the Durban list', () => {
    const row = { NAME: 'Market', ROUTE: 'Alice St', CONTACT_NA: 'A Person', CONTACT_NO: '0800' }
    const taxi = read('durban', 0, { ...row, TYPE: 'Taxi', DATE_: Date.UTC(2012, 7, 13) })
    expect(taxi).toEqual({
      stops: [
        { name: 'Market', about: 'Alice St', year: 2012, kind: 'taxi', source: 'durban', ...at },
      ],
    })
    expect(read('durban', 0, { ...row, TYPE: 'Bus' })).toMatchObject({ stops: [{ kind: 'bus' }] })
  })
})

describe('readFares', () => {
  const trip = (from: string, to: string, fare: number, year: number, x = 18.4) => ({
    attributes: {
      Origin_Rank_Ref_No: from,
      Origin_Rank_Name: `Rank ${from} `,
      O___X_Coordinate: x,
      O___Y_Coordinate: -33.9,
      Destination_Rank_Ref_No: to,
      Destination_Rank_Name: `Rank ${to}`,
      D___X_Coordinate: 18.5,
      D___Y_Coordinate: -33.8,
      Fare: fare,
      Survey_Date: Date.UTC(year, 5),
    },
  })

  it('puts the trips from a rank together, and keeps ranks that are only a destination', () => {
    const rows = [trip('1', '2', 20, 2022), trip('1', '3', 9, 2024), trip('1', '3', 12, 2023)]
    const base = { kind: 'taxi', source: 'capeTown' }
    const end = {
      ...base,
      about: 'Destination only in the survey',
      latitude: -33.8,
      longitude: 18.5,
    }
    expect(readFares(rows).stops).toEqual([
      { ...base, name: 'Rank 1', about: '2 destinations, R9 to R20', year: 2024, ...at },
      { ...end, name: 'Rank 2', year: 2022 },
      { ...end, name: 'Rank 3', year: 2024 },
    ])
  })
  it('describes a single trip, and copes without a fare or a location', () => {
    expect(readFares([trip('1', '2', 15, 2022)]).stops?.[0]?.about).toBe('1 destination, R15')
    expect(readFares([trip('1', '2', 0, 2022)]).stops?.[0]?.about).toBe('1 destination')
    expect(readFares([trip('1', '2', 15, 2022, 0)]).stops).toMatchObject([{ name: 'Rank 2' }])
  })
})

describe('readOsm', () => {
  const element = (tags: Record<string, string>) => ({ lat: -33.9, lon: 18.4, tags })

  it.each([
    [{ railway: 'station', name: 'Rosebank Station', network: 'Gautrain' }, 'train', 'Rosebank'],
    [{ highway: 'motorway_junction', ref: '746' }, 'junction', '746'],
    [{ amenity: 'taxi' }, 'taxi', 'Taxi rank'],
    [{ amenity: 'bus_station', name: 'Central' }, 'bus', 'Central'],
    [{ highway: 'bus_stop' }, 'bus', 'Bus stop'],
  ])('reads %o as %s', (tags, kind, name) => {
    expect(readOsm([element(tags)]).stops).toMatchObject([{ kind, name, source: 'osm', ...at }])
  })
  it('uses the middle of an area, and names the operator', () => {
    const area = {
      center: { lat: -33.9, lon: 18.4 },
      tags: { railway: 'halt', name: 'A', operator: 'PRASA' },
    }
    expect(readOsm([area]).stops).toMatchObject([{ about: 'PRASA', ...at }])
  })
  it.each([
    ['closed', { name: 'A', disused: 'yes' }],
    ['abandoned', { name: 'A', abandoned: 'yes' }],
    ['tourist', { name: 'A', tourism: 'attraction' }],
    ['steam', { name: 'A', usage: 'tourism' }],
    ['unnamed', {}],
  ])('leaves out %s stations', (_case, tags) => {
    expect(readOsm([element({ railway: 'station', ...tags })]).stops).toEqual([])
  })
})

describe('readAnswer', () => {
  const download = (fewest: number) => ({ url: '', fewest, read: readOsm })
  const stop = { lat: -33.9, lon: 18.4, tags: { highway: 'bus_stop' } }

  it('takes rows from city servers and from Overpass', () => {
    expect(readAnswer(download(1), { features: [stop] }).stops).toHaveLength(1)
    expect(readAnswer(download(2), { elements: [stop, stop] }).stops).toHaveLength(2)
  })
  it('refuses errors and lists that are too short', () => {
    expect(() => readAnswer(download(1), { error: { message: 'Down' } })).toThrow('Down')
    expect(() => readAnswer(download(1), {})).toThrow('Only 0 results')
  })
  it('refuses rows that no longer have the expected fields', () => {
    const renamed = { ...stop, lat: undefined }
    expect(() => readAnswer(download(1), { elements: [renamed] })).toThrow('Only 0')
  })
  it('refuses the part of a list that Overpass had when it ran out of time', () => {
    const answer = { elements: [stop], remark: 'runtime error: Query timed out' }
    expect(() => readAnswer(download(1), answer)).toThrow('timed out')
  })
})
