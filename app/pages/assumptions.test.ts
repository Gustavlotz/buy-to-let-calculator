// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { unconfirmedSettings } from '../model/store'
import AssumptionsPage from './assumptions.vue'

describe('assumptions page', () => {
  it('counts the placeholders and drops the ones that are accepted', () => {
    const wrapper = mount(AssumptionsPage)
    const before = unconfirmedSettings().length
    expect(wrapper.get('output').text()).toContain(`${before} settings are still a placeholder`)

    const accept = wrapper.findAll('.head button')
    expect(accept.length).toBeGreaterThan(0)
    for (const button of accept) void button.trigger('click')
    expect(unconfirmedSettings().length).toBeLessThan(before)
  })
})
