// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../location/shared'
import { findBlueDrop, type BlueDrop } from '../../location/water'
import BlueDropScore from './BlueDropScore.vue'

vi.mock(import('../../location/water'), async (original) => ({
  ...(await original()),
  findBlueDrop: vi.fn<typeof findBlueDrop>(),
}))

const place: Place = { placeId: 'home', address: '1 Main Rd', latitude: -34, longitude: 18.8 }
const blueDrop: BlueDrop = {
  authority: 'Stellenbosch',
  score: 69.9,
  scoreLabel: 'average',
  riskLabel: 'low',
}
const mountScore = async () => {
  const wrapper = mount(BlueDropScore, { props: { place } })
  await flushPromises()
  return wrapper
}

describe('BlueDropScore', () => {
  beforeEach(() => {
    vi.mocked(findBlueDrop).mockReset().mockResolvedValue(blueDrop)
  })

  it('shows the score and the risk', async () => {
    expect((await mountScore()).get('.finding').text()).toMatch(
      /^Stellenbosch Municipality scored 69\.9% \(average\) in the 2023 .* a low risk rating\.$/s,
    )
  })
  it("mentions the report's other score", async () => {
    vi.mocked(findBlueDrop).mockResolvedValue({ ...blueDrop, otherScore: 84.65 })
    expect((await mountScore()).text()).toContain('Another page of the report says 84.65%')
  })
  it('does not call a city a municipality as well', async () => {
    vi.mocked(findBlueDrop).mockResolvedValue({ ...blueDrop, authority: 'City of Cape Town' })
    expect((await mountScore()).text()).toMatch(/^City of Cape Town scored/)
  })
  it('shows nothing where there is no score', async () => {
    vi.mocked(findBlueDrop).mockResolvedValue(null)
    expect((await mountScore()).text()).toBe('')
  })
  it('explains a failure, and tries again', async () => {
    vi.mocked(findBlueDrop).mockRejectedValueOnce(new Error('No map'))
    const wrapper = await mountScore()
    expect(wrapper.get('output').text()).toBe('No map')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('output').text()).toBe('')
    expect(wrapper.text()).toContain('69.9%')
  })
})
