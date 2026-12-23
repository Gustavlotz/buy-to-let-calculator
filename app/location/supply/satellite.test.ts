import { describe, expect, it } from 'vitest'
import { satelliteMapUrl } from './satellite'

describe('satelliteMapUrl', () => {
  it("opens Google's satellite view at the place", () => {
    const { searchParams } = new URL(satelliteMapUrl({ latitude: -34, longitude: 18.5 }))
    expect(searchParams.get('center')).toBe('-34,18.5')
    expect(searchParams.get('basemap')).toBe('satellite')
  })
})
