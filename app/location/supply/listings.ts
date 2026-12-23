/** Neither site has a public API, so the owner counts there by hand. Checked 2026-12-23. */
const LISTING_SITES = [
  { name: 'Property24', host: 'property24.com' },
  { name: 'Private Property', host: 'privateproperty.co.za' },
]

export interface ListingLink {
  name: string
  url: string
}

/** Through Google, because each site's own address for a suburb has a number that only it knows. */
export const listingLinks = (kind: 'to rent' | 'for sale', area: string): ListingLink[] =>
  LISTING_SITES.map(({ name, host }) => {
    const search = new URLSearchParams({ q: `site:${host} ${kind} ${area}` })
    return { name, url: `https://www.google.com/search?${search}` }
  })
