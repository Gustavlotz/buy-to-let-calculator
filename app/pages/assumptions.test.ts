// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyDocument } from '../model/document'
import { confirmSetting, doc, unconfirmedSettings } from '../model/store'
import AssumptionsPage from './assumptions.vue'

describe('assumptions page', () => {
  beforeEach(() => {
    doc.value = emptyDocument()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('counts the placeholders and drops the ones that are accepted', () => {
    const wrapper = mount(AssumptionsPage)
    const before = unconfirmedSettings().length
    expect(wrapper.get('output').text()).toContain(`${before} settings are still a placeholder`)

    const accept = wrapper.findAll('.head button')
    expect(accept.length).toBeGreaterThan(0)
    for (const button of accept) void button.trigger('click')
    expect(unconfirmedSettings().length).toBeLessThan(before)
  })
  it('labels an accepted default until it has a source', async () => {
    confirmSetting('depositPct')
    const wrapper = mount(AssumptionsPage)
    const status = () => wrapper.get('output').text()
    expect(status()).toContain('1 setting is accepted, no source')
    expect(wrapper.text()).toContain('Accepted, no source')
    await wrapper.get('.source input').setValue('Bank quote')
    expect(doc.value.defaultSources).toEqual({ depositPct: 'Bank quote' })
    expect(status()).not.toContain('no source')
    expect(wrapper.text()).not.toContain('Accepted, no source')
    expect(wrapper.find('.source input').exists()).toBe(true)
  })
  it('marks the growth figures as placeholders', () => {
    const growth = unconfirmedSettings().filter((key) => key.includes('Growth'))
    expect(growth).toHaveLength(9)
  })
  it('warns about rates from the day they may have changed', () => {
    const warningOn = (day: string) => {
      vi.useFakeTimers({ now: new Date(`${day}T10:00:00Z`), toFake: ['Date'] })
      const note = mount(AssumptionsPage).find('p.warning')
      return note.exists() ? note.text().replaceAll(/\s+/g, ' ') : ''
    }
    expect(warningOn('2026-12-31')).toBe('')
    expect(warningOn('2027-01-27')).toContain('out of date: Bank initiation fee. Compare')
    expect(warningOn('2027-01-28')).toContain('Prime rate, Official interest rate')
  })
})
