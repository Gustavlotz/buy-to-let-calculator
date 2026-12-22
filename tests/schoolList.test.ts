import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { findDownload, isCheckDue, LIST_VERSION, readSchoolList } from '../scripts/schoolList.ts'

const school = {
  NatEmis: '1',
  Official_Institution_Name: "ST JOHN'S PRIMARY SCHOOL",
  Sector: 'PUBLIC',
  Type_DoE: 'ORDINARY SCHOOL',
  Phase_PED: 'PRIMARY SCHOOL',
  GIS_Lat: '-33.9',
  GIS_Long: '18.4',
  Suburb: 'CLAREMONT',
  Town_City: 'CAPE TOWN',
  Quintile: 'Q5',
  NoFeeSchool: 'Fee Charging',
}
type Row = Partial<typeof school>

/** Texts are shared and numbers are inline, as Excel saves them. */
function spreadsheet(rows: Row[], columns = Object.keys(school)): Uint8Array {
  const strings = ['<si></si>']
  const toCell = (value: string, column: number, row: number) => {
    const at = `<c r="${String.fromCodePoint(65 + column)}${row + 1}"`
    if (!value) return `${at} s="1"/>`
    if (Number.isFinite(Number(value))) return `${at}><v>${value}</v></c>`
    strings.push(`<si><t>${value.replaceAll('&', '&amp;')}</t></si>`)
    return `${at} t="s"><v>${strings.length - 1}</v></c>`
  }
  const table = [
    columns,
    ...rows.map((row) => {
      const values: Record<string, string> = { ...school, ...row }
      return columns.map((name) => values[name] ?? '')
    }),
  ]
  const body = table
    .map((cells, row) => cells.map((value, column) => toCell(value, column, row)).join(''))
    .map((cells, row) => `<row r="${row + 1}">${cells}</row>`)
    .join('')
  return zipSync({
    'xl/worksheets/sheet1.xml': strToU8(`<worksheet><sheetData>${body}</sheetData></worksheet>`),
    'xl/sharedStrings.xml': strToU8(`<sst>${strings.join('')}</sst>`),
    'docProps/core.xml': strToU8('<dcterms:modified xsi:type="x">2026-01-16T15:57:40Z<'),
  })
}
const read = (...rows: Row[]) => readSchoolList(spreadsheet(rows), 0).schools

describe('readSchoolList', () => {
  it('reads a school and the date of the list', () => {
    expect(readSchoolList(spreadsheet([{}]), 1)).toEqual({
      listDate: '2026-01-16',
      schools: [
        {
          id: '1',
          name: "St John's Primary School",
          town: 'Cape Town',
          kind: 'primary',
          about: 'Public, charges fees',
          latitude: -33.9,
          longitude: 18.4,
        },
      ],
    })
  })
  it.each([
    ['swapped columns', { GIS_Lat: '18.4', GIS_Long: '-33.9' }],
    ['a missing decimal point', { GIS_Lat: '184', GIS_Long: '-339' }],
    ['a decimal comma', { GIS_Lat: '-33,9', GIS_Long: '18,4' }],
  ])('repairs coordinates with %s', (_problem, row) => {
    expect(read(row)).toMatchObject([{ latitude: -33.9, longitude: 18.4 }])
  })
  it('leaves out schools without a usable location or phase', () => {
    expect(
      read({ GIS_Lat: '', GIS_Long: '' }, { GIS_Lat: '0', GIS_Long: '0' }, { Phase_PED: 'ECD' }),
    ).toEqual([])
  })
  it.each([
    [{ Phase_PED: 'SECONDARY SCHOOL' }, 'high'],
    [{ Phase_PED: 'INTERMEDIATE SCHOOL' }, 'combined'],
    [{ Type_DoE: 'SPECIAL NEEDS EDUCATION CENTRE' }, 'special'],
  ])('sorts %o as %s', (row, kind) => {
    expect(read(row)).toMatchObject([{ kind }])
  })
  it.each([
    [{ Sector: 'Independent' }, 'Independent'],
    [{ NoFeeSchool: 'No Fee' }, 'Public, no fees'],
    [{ NoFeeSchool: 'YES' }, 'Public, no fees'],
    [{ NoFeeSchool: 'NO' }, 'Public, charges fees'],
    [{ Quintile: 'Q1' }, 'Public'],
    [{ NoFeeSchool: '99' }, 'Public'],
  ])('describes %o as %s', (row, about) => {
    expect(read(row)).toMatchObject([{ about }])
  })
  it('uses the suburb when the town is unknown, and keeps mixed-case names', () => {
    expect(
      read(
        { Town_City: '99', Official_Institution_Name: 'Arts & Crafts PS' },
        { Town_City: '', Suburb: 'Unknown' },
      ),
    ).toMatchObject([{ town: 'Claremont', name: 'Arts & Crafts PS' }, { town: '' }])
  })
  it('refuses a list that looks wrong', () => {
    expect(() => readSchoolList(spreadsheet([{}]))).toThrow('only 1 usable schools')
    expect(() => readSchoolList(spreadsheet([{}], ['NatEmis', 'Sector']))).toThrow('GIS_Lat')
    expect(() => readSchoolList(zipSync({ 'other.xml': strToU8('') }))).toThrow(
      'not the expected spreadsheet',
    )
  })
})

describe('findDownload', () => {
  const page = 'https://example.test/list/page.aspx'

  it('finds the national list among the provinces', () => {
    const html = `<a href="/LinkClick.aspx?t=1&amp;m=2" target="_self">Gauteng</a>
      <a href="/LinkClick.aspx?t=3&amp;m=4" target="_self">National </a>`
    expect(findDownload(html, page)).toBe('https://example.test/LinkClick.aspx?t=3&m=4')
  })
  it('says when there is no link', () => {
    expect(() => findDownload('<a href="/x">National</a>', page)).toThrow('no link')
  })
})

describe('isCheckDue', () => {
  const now = new Date('2026-12-22T10:00:00Z')
  const saved = (checkedOn: string, version = LIST_VERSION) => ({ version, checkedOn })

  it.each([
    ['nothing is saved', null, true],
    ['the last check was 29 days ago', saved('2026-11-23T10:00:00Z'), false],
    ['the last check was 30 days ago', saved('2026-11-22T10:00:00Z'), true],
    ['the saved list has an old layout', saved('2026-12-22T09:00:00Z', 0), true],
    ['the date is unreadable', saved(''), true],
  ])('when %s', (_case, list, due) => {
    expect(isCheckDue(list, now)).toBe(due)
  })
})
