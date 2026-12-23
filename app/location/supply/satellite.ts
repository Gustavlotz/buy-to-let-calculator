import type { Coordinates } from '../shared'

/** Google's own satellite view, which has no date and can be some years old. */
export const satelliteMapUrl = ({ latitude, longitude }: Coordinates): string =>
  `https://www.google.com/maps/@?${new URLSearchParams({
    api: '1',
    map_action: 'map',
    center: `${latitude},${longitude}`,
    zoom: '18',
    basemap: 'satellite',
  })}`
