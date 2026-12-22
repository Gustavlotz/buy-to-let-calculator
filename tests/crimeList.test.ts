import { describe, expect, it } from 'vitest'
import {
  CATEGORIES,
  readCrimeList,
  readCsv,
  readPoliceAreas,
  type CountRow,
} from '../scripts/crimeList.ts'

const FILLER = Array.from({ length: 1000 }, (_, index) => `x${index}`)
const HEADER = 'id,name,district,province,lat,lon'
const toCsv = (...rows: string[]) =>
  [HEADER, ...FILLER.map((id) => `${id},Name ${id},,,,`), ...rows].join('\n')
const MOWBRAY = 'mowbray,Mowbray,City of Cape Town District,Western Cape,-33.95,18.47'

const counts = (id: string, period: string, count = 5, categories = CATEGORIES): CountRow[] =>
  categories.map((category) => ({ station_id: id, category, period, count: BigInt(count) }))
const months = (start: number) =>
  Array.from({ length: 12 }, (_, index) => {
    const month = String(((index + 3) % 12) + 1).padStart(2, '0')
    return `${index < 9 ? start : start + 1}-${month}`
  })
const read = (rows: CountRow[], stations = toCsv(MOWBRAY), population = 'station_id,population') =>
  readCrimeList([...FILLER.flatMap((id) => counts(id, '2024/25')), ...rows], stations, population)
const mowbray = (rows: CountRow[], population?: string) =>
  read(rows, undefined, population).stations.find(({ name }) => name === 'Mowbray')

describe('readCsv', () => {
  it('reads quoted and empty cells and Windows line ends', () => {
    expect(readCsv('a,b,c\r\n"x, y",,3\r\n')).toEqual([{ a: 'x, y', b: '', c: '3' }])
  })
})

describe('readCrimeList', () => {
  it('describes a station and lines up its years', () => {
    const rows = [...counts('mowbray', '2023/24', 7), ...counts('mowbray', '2024/25', 9)]
    expect(read(rows).years).toEqual([2023, 2024])
    expect(mowbray(rows, 'station_id,population\nmowbray,10951')).toMatchObject({
      district: 'City of Cape Town',
      position: { latitude: -33.95, longitude: 18.47 },
      population: 10951,
      counts: { murder: [7, 9] },
    })
  })
  it('adds up twelve months only when there is no yearly figure', () => {
    const rows = [
      ...counts('mowbray', '2024/25', 9),
      ...[2024, 2025].flatMap((year) => months(year).flatMap((m) => counts('mowbray', m, 2))),
      ...counts('mowbray', '2026-04', 2),
    ]
    expect(read(rows).years).toEqual([2024, 2025])
    expect(mowbray(rows)?.counts.murder).toEqual([9, 24])
  })
  it('has no figure for a year without any crime at all', () => {
    const rows = [...counts('mowbray', '2023/24', 0), ...counts('mowbray', '2024/25', 9)]
    expect(mowbray(rows)?.counts.murder).toEqual([null, 9])
  })
  it('leaves out a station that never had figures', () => {
    expect(mowbray(counts('mowbray', '2024/25', 0))).toBeUndefined()
  })
  it('keeps the last eleven years', () => {
    const rows = Array.from({ length: 14 }, (_, n) =>
      counts('mowbray', `${2011 + n}/${String(12 + n)}`),
    ).flat()
    const { years } = read(rows)
    expect([years.length, years[0], years.at(-1)]).toEqual([11, 2014, 2024])
  })
  it('rejects figures that look wrong', () => {
    expect(() => read(counts('mowbray', '2025'))).toThrow('not a police year or a month')
    expect(() => readCrimeList(counts('mowbray', '2024/25'), toCsv(MOWBRAY), '')).toThrow(
      'Only 1 stations',
    )
    expect(() => read([], toCsv(MOWBRAY, 'x0,Name x1,,,,'))).toThrow('same name')
    const withoutMurder = CATEGORIES.filter((category) => category !== 'murder')
    const rows = FILLER.flatMap((id) => counts(id, '2024/25', 5, withoutMurder))
    expect(() => readCrimeList(rows, toCsv(), '')).toThrow('No figures for murder')
  })
})

describe('readPoliceAreas', () => {
  const ring = [
    [18, -34],
    [19, -34],
    [19, -33],
  ]
  const feature = (id: string, geometry: object) => ({ properties: { id }, geometry })
  const filler = FILLER.map((id) => feature(id, { type: 'Polygon', coordinates: [ring] }))

  it('names the areas and gives them all a list of polygons', () => {
    const multi = feature('mowbray', { type: 'MultiPolygon', coordinates: [[ring], [ring]] })
    const unknown = feature('unknown', { type: 'Polygon', coordinates: [ring] })
    const { areas } = readPoliceAreas({ features: [...filler, multi, unknown] }, toCsv(MOWBRAY))
    expect(areas).toHaveLength(1001)
    expect(areas[0]).toEqual({ station: 'Name x0', polygons: [[ring]] })
    expect(areas.at(-1)).toEqual({ station: 'Mowbray', polygons: [[ring], [ring]] })
  })
  it('rejects a map with too few areas', () => {
    expect(() => readPoliceAreas({ features: [] }, toCsv())).toThrow('Only 0 stations')
  })
})
