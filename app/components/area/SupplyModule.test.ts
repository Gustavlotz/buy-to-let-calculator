// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SupplyModule from './SupplyModule.vue'

const mountModule = () => mount(SupplyModule, { props: { place: null, notes: '' } })

describe('SupplyModule', () => {
  it('labels each part as not built, but not the module itself', () => {
    const wrapper = mountModule()
    expect(wrapper.findAll('h4').map((title) => title.text())).toEqual([
      'Rental competition now',
      'How fast they let',
      'Units for sale',
      'Planned developments',
      'Construction on the ground',
    ])
    expect(wrapper.findAll('.part .badge')).toHaveLength(5)
    expect(wrapper.findAll('.badge')).toHaveLength(5)
  })
  it('keeps notes without a location', async () => {
    const wrapper = mountModule()
    await wrapper.get('textarea').setValue('Two new blocks next door')
    expect(wrapper.emitted('update:notes')).toEqual([['Two new blocks next door']])
  })
})
