// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'
import { localToday } from '../format'
import { addProperty, doc, updateCheck } from '../model/store'
import DueDiligence from './DueDiligence.vue'

const current = () => doc.value.properties[0]!
const mountChecklist = () => mount(DueDiligence, { props: { property: current() } })

describe('due diligence checklist', () => {
  beforeEach(() => {
    doc.value.properties = []
    addProperty()
  })

  it('saves every part of a check', async () => {
    const wrapper = mountChecklist()
    await wrapper.get('#check-inspection').setValue('concern')
    expect(current().checklist.inspection.checkedOn).toBe(localToday())

    await wrapper.get('#check-inspection-note').setValue('Damp in the bathroom')
    await wrapper.get('#check-inspection-source').setValue('Home inspector')
    await wrapper.get('#check-inspection-date').setValue('2026-12-20')
    const item = wrapper.findAll('.item').find((row) => row.find('#check-inspection').exists())
    await item?.get('input[inputmode="decimal"]').setValue('3 500')
    expect(current().checklist.inspection).toEqual({
      status: 'concern',
      note: 'Damp in the bathroom',
      source: 'Home inspector',
      checkedOn: '2026-12-20',
      cost: 3_500,
    })
    expect(wrapper.text()).toContain('21 not checked, 1 concern')
  })
  it('clears the date but keeps the note when a check is reopened', async () => {
    updateCheck(current(), 'safety', { status: 'ok', note: 'Quiet', checkedOn: '2026-12-20' })
    await mountChecklist().get('#check-safety').setValue('unchecked')
    expect(current().checklist.safety).toMatchObject({ note: 'Quiet', checkedOn: '' })
  })
  it('asks for a note when a check does not apply', async () => {
    const wrapper = mountChecklist()
    await wrapper.get('#check-agmMinutes').setValue('notApplicable')
    expect(wrapper.get('#check-agmMinutes-problem').text()).toContain('Say why')
    expect(wrapper.text()).toContain('22 not checked')

    await wrapper.get('#check-agmMinutes-note').setValue('Freehold house')
    expect(wrapper.get('#check-agmMinutes-problem').text()).toBe('')
    expect(wrapper.text()).toContain('21 not checked')
  })
  it('names the group of fields after its check', () => {
    const group = mountChecklist()
      .findAll('[role="group"]')
      .find((row) => row.find('#check-inspection-note').exists())
    expect(group?.attributes('aria-labelledby')).toBe('check-inspection-label')
    expect(group?.get('#check-inspection-label').text()).toBe('Inspection')
  })
  it('shows the verdict', async () => {
    const wrapper = mountChecklist()
    expect(wrapper.get('.badge').text()).toContain('Incomplete')
    await wrapper.get('#check-titleDeed').setValue('dealBreaker')
    expect(wrapper.get('.badge').text()).toContain('Fails')
  })
  it('rules out the body corporate checks and restores them', async () => {
    updateCheck(current(), 'levyArrears', { status: 'dealBreaker', note: 'Large', cost: 500 })
    const before = JSON.stringify(current().checklist)
    const wrapper = mountChecklist()
    const arrears = () => wrapper.get<HTMLSelectElement>('#check-levyArrears').element
    expect(wrapper.get('.badge').text()).toContain('Fails')

    await wrapper.get('#no-body-corporate').setValue(true)
    expect(arrears()).toMatchObject({ value: 'notApplicable', disabled: true })
    expect(wrapper.get('.badge').text()).toContain('Incomplete')
    expect(wrapper.text()).toContain('14 not checked')
    expect(wrapper.get('.missing').text()).toContain('7 essential checks')
    expect(wrapper.get('.missing').text()).not.toContain('levies')

    await wrapper.get('#no-body-corporate').setValue(false)
    expect(arrears()).toMatchObject({ value: 'dealBreaker', disabled: false })
    expect(wrapper.get<HTMLTextAreaElement>('#check-levyArrears-note').element.value).toBe('Large')
    expect(JSON.stringify(current().checklist)).toBe(before)
  })
})
