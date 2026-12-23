// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import SearchStatus from './SearchStatus.vue'

const mountStatus = (props: { status: string; problem?: string }) =>
  mount(SearchStatus, { props: { label: 'Job search', ...props }, attachTo: document.body })

afterEach(() => {
  document.body.innerHTML = ''
})

describe('SearchStatus', () => {
  it('shows only the status while nothing is wrong, and leaves the focus alone', () => {
    const wrapper = mountStatus({ status: 'Counting jobs…' })
    expect(wrapper.get('output').text()).toBe('Counting jobs…')
    expect(wrapper.find('button').exists()).toBe(false)
    expect(document.activeElement).toBe(document.body)
  })
  it('names the search on the button', () => {
    const wrapper = mountStatus({ status: '', problem: 'No answer' })
    expect(wrapper.get('output').text()).toBe('No answer')
    expect(wrapper.get('button').text()).toBe('Try again Job search')
  })
  it('keeps the focus when the button goes away', async () => {
    const wrapper = mountStatus({ status: '', problem: 'No answer' })
    const button = wrapper.get('button')
    button.element.focus()
    await button.trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
    await wrapper.setProps({ status: 'Counting jobs…', problem: undefined })
    expect(document.activeElement).toBe(wrapper.get('output').element)
  })
})
