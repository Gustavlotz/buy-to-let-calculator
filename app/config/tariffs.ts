import { officialTariffs, officialTariffSources } from './officialTariffs'
import { property24Source, toTariffs, type Property24Snapshot } from './property24'
import snapshot from './property24.json'
import type { Source, Tariffs } from './tariffTypes'

export type TariffSource = 'official' | 'property24'

export const TARIFFS: Record<TariffSource, Tariffs> = {
  official: officialTariffs,
  property24: toTariffs((snapshot as Property24Snapshot).data),
}

export const TARIFF_SOURCES: Source[] = [
  ...officialTariffSources,
  property24Source(snapshot as Property24Snapshot),
]
