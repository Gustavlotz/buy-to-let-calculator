import { describe, expect, it } from 'vitest'
import { readSites } from '../scripts/buildingSiteList.ts'

const now = new Date('2026-12-23T10:00:00Z')
const way = (id: number, changes: object = {}) => ({
  id,
  timestamp: '2026-05-01T10:00:00Z',
  user: 'A Person',
  center: { lat: -33.9196622, lon: 18.4334774 },
  tags: { building: 'construction' },
  ...changes,
})
/** Enough old sites for the answer to look complete. */
const old = Array.from({ length: 2000 }, (_, id) => way(id, { timestamp: '2017-01-01T00:00:00Z' }))
const read = (...elements: object[]) => readSites({ elements: [...old, ...elements] }, now)

describe('readSites', () => {
  it('keeps recent sites, without the mapper', () => {
    expect(read(way(5000, { tags: { construction: 'apartments', name: 'The Modern' } }))).toEqual([
      {
        id: 'way/5000',
        kind: 'building',
        name: 'The Modern',
        about: 'apartments',
        latitude: -33.91966,
        longitude: 18.43348,
        editedOn: '2026-05-01',
      },
    ])
  })
  it('tells land from buildings', () => {
    expect(
      read(
        way(1, { tags: { landuse: 'brownfield' } }),
        way(2, { tags: { landuse: 'greenfield' } }),
        way(3, { tags: { landuse: 'construction', construction: 'yes' } }),
        way(4, { tags: undefined }),
      ),
    ).toMatchObject([
      { kind: 'land', about: 'cleared for rebuilding' },
      { kind: 'land', about: 'open land set aside for building' },
      { kind: 'building', about: '' },
      { kind: 'building', about: '' },
    ])
  })
  it('leaves out a site without a position', () => {
    expect(read(way(1, { center: undefined }))).toEqual([])
  })
  it('refuses a broken download', () => {
    expect(() => readSites({ elements: [way(1)] }, now)).toThrow('Only 1 results')
    expect(() => readSites({ remark: 'runtime error: out of memory' }, now)).toThrow(
      'out of memory',
    )
    expect(() => readSites({}, now)).toThrow('Only 0 results')
  })
})
