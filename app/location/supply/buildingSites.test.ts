import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../shared'
import type { BuildingSite } from './buildingSiteTypes'

const place: Place = { placeId: 'home', address: '', latitude: -34, longitude: 18.5 }
const site = (id: string, north: number, changes: Partial<BuildingSite> = {}): BuildingSite => ({
  id,
  kind: 'building',
  name: '',
  about: '',
  latitude: -34 + north,
  longitude: 18.5,
  editedOn: '2026-05-01',
  ...changes,
})
const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)
const answer = (checkedOn: string, ...sites: BuildingSite[]) => {
  fetchMock.mockResolvedValue(Response.json({ version: 1, checkedOn, licence: '', sites }))
}

describe('findBuildingSites', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('lists the sites within 1 km by kind, with the nearest first', async () => {
    answer(
      '2026-12-23',
      site('far', 0.02),
      site('second', 0.005),
      site('first', 0.001, { name: 'The Modern', about: 'apartments' }),
      site('land', 0.002, { kind: 'land', about: 'cleared for rebuilding' }),
    )
    const { findBuildingSites } = await import('./buildingSites')
    const [building, land] = await findBuildingSites(place)
    expect(building?.items).toMatchObject([
      { placeId: 'first', name: 'The Modern', about: 'apartments, map changed 01 May 2026' },
      { placeId: 'second', name: 'Building site', about: 'map changed 01 May 2026' },
    ])
    expect(building?.items[0]?.url).toContain('basemap=satellite')
    expect(land?.items).toMatchObject([{ placeId: 'land', name: 'Open land' }])
  })
  it('does not take a list that was never downloaded for an empty area', async () => {
    answer('')
    const { findBuildingSites } = await import('./buildingSites')
    await expect(findBuildingSites(place)).rejects.toThrow('building sites is not available')
  })
})
