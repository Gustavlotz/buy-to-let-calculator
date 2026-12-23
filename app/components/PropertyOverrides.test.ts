// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { emptyDocument } from '../model/document'
import {
  acceptedWithoutSource,
  addProperty,
  confirmSetting,
  doc,
  setAssumption,
  setOverride,
} from '../model/store'
import PropertyOverrides from './PropertyOverrides.vue'

const current = () => doc.value.properties[0]!
const mountOverrides = () => mount(PropertyOverrides, { props: { property: current() } })

describe('PropertyOverrides', () => {
  beforeEach(() => {
    doc.value = emptyDocument()
    addProperty()
  })

  it('takes a source for an override that is equal to the default', async () => {
    const { depositPct } = doc.value.assumptions
    setAssumption('depositPct', depositPct + 5)
    setOverride(current(), 'depositPct', depositPct)
    const wrapper = mountOverrides()
    expect(wrapper.text()).toContain('Accepted, no source')
    await wrapper.get('.source input').setValue('Bank quote')
    expect(acceptedWithoutSource(current())).toEqual([])
    expect(wrapper.text()).not.toContain('Accepted, no source')
  })
  it('takes a source for a trust setting when only this property has a trust', () => {
    confirmSetting('trustAnnualCost')
    setAssumption('owner', 'individual')
    setOverride(current(), 'owner', 'trust')
    expect(mountOverrides().findAll('.source')).toHaveLength(1)
  })
  it('leaves the source to the Assumptions page when the default is shared', () => {
    confirmSetting('depositPct')
    expect(mountOverrides().find('.source').exists()).toBe(false)
  })
})
