import { onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import type { Place } from '../../location/googlePlaces'

export interface AreaSearch<T> {
  result: Ref<T | undefined>
  status: Ref<string>
  load: () => Promise<void>
}

/**
 * Searches again for each place and drops late answers for the one before. `search` reports
 * failures in its result, so that one source can fail and leave the others' results. A change in
 * `getOther` also searches again, but only once when the place changes with it.
 */
export function useAreaSearch<T>(
  getPlace: () => Place | null,
  busyText: string,
  search: (place: Place, signal: AbortSignal) => Promise<T>,
  getOther: () => unknown = () => undefined,
): AreaSearch<T> {
  const result = shallowRef<T>()
  const status = ref('')
  let running: AbortController | undefined

  async function load(): Promise<void> {
    running?.abort()
    result.value = undefined
    status.value = ''
    const place = getPlace()
    if (!place) return
    running = new AbortController()
    const { signal } = running
    status.value = busyText
    const found = await search(place, signal)
    if (signal.aborted) return
    status.value = ''
    result.value = found
  }

  watch([getPlace, getOther], load, { immediate: true })
  onScopeDispose(() => running?.abort())
  return { result, status, load }
}
