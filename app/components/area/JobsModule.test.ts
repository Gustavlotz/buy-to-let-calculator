// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Place } from '../../location/shared'
import { findJobs } from '../../location/jobs'
import JobsModule from './JobsModule.vue'

vi.mock(import('../../location/jobs'), async (original) => ({
  ...(await original()),
  findJobs: vi.fn<typeof findJobs>(),
}))

const place: Place = { placeId: 'home', address: '1 Main Rd', latitude: -33.9, longitude: 18.4 }
const mountModule = async (chosen: Place | null = place) => {
  const wrapper = mount(JobsModule, { props: { place: chosen, notes: '' } })
  await flushPromises()
  return wrapper
}

describe('JobsModule', () => {
  beforeEach(() => {
    vi.mocked(findJobs).mockReset()
  })

  it('does not search without a location, but keeps notes', async () => {
    const wrapper = await mountModule(null)
    expect(findJobs).not.toHaveBeenCalled()
    expect(wrapper.find('.finding').exists()).toBe(false)
    await wrapper.get('textarea').setValue('Near the business park')
    expect(wrapper.emitted('update:notes')).toEqual([['Near the business park']])
  })
  it('shows the number of jobs nearby and its source', async () => {
    vi.mocked(findJobs).mockResolvedValue({ year: 2024, jobs: 326_578, unplacedShare: 0.111 })
    const wrapper = await mountModule()
    expect(wrapper.get('.finding').text()).toMatch(/326\u00a0600 formal jobs within\s+10 km/)
    expect(wrapper.get('.warning').text()).toMatch(/2024 tax year.*Spatial Tax Panel/s)
    expect(wrapper.get('.finding + .note').text()).toMatch(
      /^Not counted: 11,1% of the formal jobs in this\s/,
    )
  })
  it.each([
    [0, 'Fewer than 100'],
    [99, 'Fewer than 100'],
    [100, 'About 100'],
  ])('describes %i jobs as "%s"', async (jobs, text) => {
    vi.mocked(findJobs).mockResolvedValue({ year: 2024, jobs })
    const wrapper = await mountModule()
    expect(wrapper.get('.finding').text()).toContain(`${text} formal jobs`)
  })
  it('says when there are no figures', async () => {
    vi.mocked(findJobs).mockResolvedValue({ year: 2024, jobs: null })
    const wrapper = await mountModule()
    expect(wrapper.get('.finding').text()).toBe('There are no job figures for this location.')
    expect(wrapper.find('.finding + .note').exists()).toBe(false)
  })
  it('explains a failure and tries again', async () => {
    vi.mocked(findJobs).mockRejectedValue(new Error('Not ready'))
    const wrapper = await mountModule()
    expect(wrapper.get('output').text()).toBe('Not ready')
    vi.mocked(findJobs).mockResolvedValue({ year: 2024, jobs: 5_000 })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('output').text()).toBe('')
    expect(wrapper.text()).toContain('5\u00a0000 formal jobs')
  })
})
