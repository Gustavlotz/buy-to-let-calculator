import { strFromU8, unzipSync } from 'fflate'
import type { ListedSchool, SchoolList } from '../app/location/schools.ts'

/** Raise this when the saved fields change, so that saved lists are rebuilt. */
export const LIST_VERSION = 1

const CHECK_EVERY_DAYS = 30
/** The 2025 list has about 25 500. Far fewer means a broken download or a changed layout. */
const FEWEST_SCHOOLS = 20_000

const SHEET = 'xl/worksheets/sheet1.xml'
const STRINGS = 'xl/sharedStrings.xml'
const PROPERTIES = 'docProps/core.xml'

const COLUMNS = [
  'NatEmis',
  'Official_Institution_Name',
  'Sector',
  'Type_DoE',
  'Phase_PED',
  'GIS_Lat',
  'GIS_Long',
  'Suburb',
  'Town_City',
  'Quintile',
  'NoFeeSchool',
] as const
type Row = Record<(typeof COLUMNS)[number], string>

export function isCheckDue(
  saved: Pick<SchoolList, 'version' | 'checkedOn'> | null,
  now: Date,
): boolean {
  if (saved?.version !== LIST_VERSION) return true
  const days = (now.getTime() - Date.parse(saved.checkedOn)) / (24 * 60 * 60 * 1000)
  return Number.isNaN(days) || days >= CHECK_EVERY_DAYS
}

/** The page lists a file for each province and one named "National". Its address may change. */
export function findDownload(html: string, pageUrl: string): string {
  const link = /href="([^"]*LinkClick\.aspx[^"]*)"[^>]*>\s*National\b/i.exec(html)?.[1]
  if (!link) throw new Error('The downloads page has no link to the national list')
  return new URL(link.replaceAll('&amp;', '&'), pageUrl).href
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decode(text: string): string {
  return text.replaceAll(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (entity, hex, decimal, name) => {
    if (hex) return String.fromCodePoint(Number.parseInt(String(hex), 16))
    if (decimal) return String.fromCodePoint(Number(decimal))
    return ENTITIES[String(name)] ?? entity
  })
}

/** Cells refer to texts by position, so an empty text must still take its place. */
function readStrings(xml: string): string[] {
  return xml
    .split('</si>')
    .slice(0, -1)
    .map((item) =>
      Array.from(item.matchAll(/<t(?: [^>]*)?>([^<]*)</g), ([, text = '']) => decode(text)).join(
        '',
      ),
    )
}

/** An .xlsx file is a zip of XML files. This reads the first sheet, a row at a time. */
function* readRows(files: Record<string, Uint8Array>): Generator<Map<string, string>> {
  const [sheet, strings] = [files[SHEET], files[STRINGS]]
  if (!sheet || !strings) throw new Error('The download is not the expected spreadsheet')
  const texts = readStrings(strFromU8(strings))
  for (const row of strFromU8(sheet).split('</row>')) {
    const cells = new Map<string, string>()
    for (const [, column = '', attributes = '', value = ''] of row.matchAll(
      /<c r="([A-Z]+)\d+"([^>]*)>(?:<v>([^<]*)<)?/g,
    )) {
      const text = attributes.includes('t="s"') ? texts[Number(value)] : decode(value)
      cells.set(column, (text ?? '').trim())
    }
    if (cells.size > 0) yield cells
  }
}

/** Northern Cape leaves out the decimal point: 248615 is 24.8615. */
function toDegrees(text: string): number {
  const value = Number.parseFloat(text.replace(',', '.'))
  const digits = Math.trunc(Math.abs(value)).toString().length
  return digits > 2 ? value / 10 ** (digits - 2) : value
}

/** Some provinces swap the two columns. In South Africa only the latitude is negative. */
function findCoordinates(row: Row): Pick<ListedSchool, 'latitude' | 'longitude'> | null {
  const [latitude = 0, longitude = 0] = [toDegrees(row.GIS_Lat), toDegrees(row.GIS_Long)].toSorted(
    (a, b) => a - b,
  )
  const inSouthAfrica = latitude > -35 && latitude < -22 && longitude > 16 && longitude < 33
  return inSouthAfrica ? { latitude, longitude } : null
}

const KINDS: Record<string, ListedSchool['kind']> = {
  'PRIMARY SCHOOL': 'primary',
  'SECONDARY SCHOOL': 'high',
  'COMBINED SCHOOL': 'combined',
  'INTERMEDIATE SCHOOL': 'combined',
}

function findKind(row: Row): ListedSchool['kind'] | undefined {
  return row.Type_DoE.toUpperCase().startsWith('SPECIAL NEEDS')
    ? 'special'
    : KINDS[row.Phase_PED.toUpperCase()]
}

/** Gauteng answers yes or no to "no-fee school?"; the other provinces write it out. */
const NO_FEES = new Set(['NO FEE', 'YES'])
const FEES = new Set(['FEE CHARGING', 'NO'])
/** Schools in poorer quintiles, or in none, are often marked as charging fees when they do not. */
const NORMALLY_FEES = new Set(['Q4', 'Q5'])

function describe(row: Row): string {
  if (row.Sector.toUpperCase() === 'INDEPENDENT') return 'Independent'
  const answer = row.NoFeeSchool.toUpperCase()
  if (NO_FEES.has(answer)) return 'Public, no fees'
  if (FEES.has(answer) && NORMALLY_FEES.has(row.Quintile)) return 'Public, charges fees'
  return 'Public'
}

function toTitleCase(text: string): string {
  if (text !== text.toUpperCase()) return text
  return text
    .toLowerCase()
    .replaceAll(/(?<![\p{L}\p{N}'’])\p{L}/gu, (letter) => letter.toUpperCase())
}

const UNKNOWN = new Set(['', '0', '99', 'N/A', 'UNKNOWN', 'OUTSIDE A TOWN'])

function toSchool(row: Row): ListedSchool[] {
  const kind = findKind(row)
  const coordinates = findCoordinates(row)
  if (!kind || !coordinates) return []
  const town = [row.Town_City, row.Suburb].find((name) => !UNKNOWN.has(name.toUpperCase())) ?? ''
  return [
    {
      id: row.NatEmis,
      name: toTitleCase(row.Official_Institution_Name),
      town: toTitleCase(town),
      kind,
      about: describe(row),
      ...coordinates,
    },
  ]
}

export function readSchoolList(
  spreadsheet: Uint8Array,
  fewest = FEWEST_SCHOOLS,
): Pick<SchoolList, 'listDate' | 'schools'> {
  const files = unzipSync(spreadsheet, {
    filter: ({ name }) => [SHEET, STRINGS, PROPERTIES].includes(name),
  })
  const rows = readRows(files)
  const first = rows.next()
  const header = new Map<string, string>()
  if (!first.done) for (const [column, name] of first.value) header.set(name, column)
  const missing = COLUMNS.filter((name) => !header.has(name))
  if (missing.length > 0) throw new Error(`The list has no column ${missing.join(', ')}`)

  const schools: ListedSchool[] = []
  for (const cells of rows) {
    const row = Object.fromEntries(
      COLUMNS.map((name) => [name, cells.get(header.get(name) ?? '') ?? '']),
    ) as Row
    schools.push(...toSchool(row))
  }
  if (schools.length < fewest) {
    throw new Error(`The list has only ${schools.length} usable schools, which looks wrong`)
  }
  const properties = files[PROPERTIES] ? strFromU8(files[PROPERTIES]) : ''
  const listDate = /<dcterms:modified[^>]*>(\d{4}-\d\d-\d\d)/.exec(properties)?.[1] ?? ''
  return { listDate, schools }
}
