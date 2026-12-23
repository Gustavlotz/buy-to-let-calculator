// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { addProperty, doc, updateCheck, updateProperty } from '../model/store'
import PropertiesPage from './index.vue'

const navigateTo = vi.fn<(to: string) => void>()

const mountPage = () =>
  mount(PropertiesPage, {
    global: { mocks: { navigateTo }, stubs: { NuxtLink: { template: '<a><slot /></a>' } } },
  })
const press = (wrapper: ReturnType<typeof mountPage>, label: string) =>
  wrapper
    .findAll('button')
    .find((button) => button.text() === label)
    ?.trigger('click')
const names = () => doc.value.properties.map(({ name }) => name)

describe('properties page', () => {
  beforeEach(() => {
    navigateTo.mockReset()
    doc.value.properties = []
  })

  it('opens a new property from the empty page', async () => {
    const wrapper = mountPage()
    expect(wrapper.text()).toContain('Nothing here yet')
    await press(wrapper, 'Add property')
    expect(navigateTo).toHaveBeenCalledWith(`/properties/${doc.value.properties[0]!.id}`)
  })
  it('shows figures only once there is a price and rent', async () => {
    addProperty()
    const wrapper = mountPage()
    expect(wrapper.get('li').text()).toContain('No price yet')
    expect(wrapper.get('li').text()).toContain('Needs price and rent')
    expect(wrapper.find('dl').exists()).toBe(false)

    updateProperty(doc.value.properties[0]!, { area: 'Claremont', price: 1_000_000, rent: 10_000 })
    await nextTick()
    expect(wrapper.get('li p').text()).toMatch(/^Claremont, R/)
    expect(wrapper.findAll('dd')).toHaveLength(3)
  })
  it('shows the overall verdict and what is left to check', () => {
    addProperty()
    updateCheck(doc.value.properties[0]!, 'inspection', { status: 'concern' })
    const text = mountPage().get('li').text()
    expect(text).toContain('Incomplete')
    expect(text).toContain('21 not checked, 1 concern')
    expect(text).toContain('attorney sundries are an estimate')
    expect(text).toContain('Missing: asking price, rent, levies, rates and taxes')
  })
  it('edits, duplicates and deletes a property', async () => {
    const id = addProperty()
    updateProperty(doc.value.properties[0]!, { name: 'Flat' })
    const wrapper = mountPage()
    await press(wrapper, 'Edit')
    expect(navigateTo).toHaveBeenCalledWith(`/properties/${id}`)
    await press(wrapper, 'Duplicate')
    expect(names()).toHaveLength(2)

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await press(wrapper, 'Delete')
    expect(names()).toHaveLength(2)
    confirm.mockReturnValue(true)
    await press(wrapper, 'Delete')
    expect(doc.value.properties.map((property) => property.id)).not.toContain(id)
    expect(names()).toHaveLength(1)
  })
})
