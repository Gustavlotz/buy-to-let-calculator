import { setTimeout as wait } from 'node:timers/promises'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { downloadJson, isPaused } from '../scripts/overpass.ts'

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn<typeof wait>() }))
const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)
const status = (code: number) => new Response('busy', { status: code })
const download = (query?: string) =>
  downloadJson({ url: 'https://maps.test/api', query }, 'test/1.0', new AbortController().signal)

describe('downloadJson', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    vi.mocked(wait).mockClear()
  })

  it('waits while the server is busy', async () => {
    fetchMock.mockResolvedValueOnce(status(504)).mockResolvedValueOnce(Response.json({ ok: 1 }))
    expect(await download('query')).toEqual({ ok: 1 })
    expect(wait).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe('POST')
  })
  it('gives up after four more tries', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(status(429)))
    await expect(download()).rejects.toThrow('maps.test answered with status 429')
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })
  it('does not ask again after a refusal or an answer that is not a list', async () => {
    fetchMock.mockResolvedValueOnce(status(403)).mockResolvedValueOnce(new Response('<html>'))
    await expect(download()).rejects.toThrow('status 403')
    await expect(download()).rejects.toThrow('maps.test did not send a list')
    expect(wait).not.toHaveBeenCalled()
  })
})

describe('isPaused', () => {
  it('leaves the server alone for an hour after a failure', () => {
    const now = new Date('2026-12-23T10:00:00Z')
    expect(isPaused('2026-12-23T09:30:00Z', now)).toBe(true)
    expect(isPaused('2026-12-23T08:30:00Z', now)).toBe(false)
    expect(isPaused(undefined, now)).toBe(false)
  })
})
