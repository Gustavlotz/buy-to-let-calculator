// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDocument } from '../model/document'
import { confirmSetting, doc, unconfirmedSettings } from '../model/store'
import AssumptionsPage from './assumptions.vue'

describe('assumptions page', () => {
  beforeEach(() => {
    doc.value = emptyDocument()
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
})
