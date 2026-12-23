<script setup lang="ts" generic="Key extends string">
import { onMounted, useTemplateRef, watch } from 'vue'

const { tabs } = defineProps<{ tabs: readonly { key: Key; label: string }[]; label: string }>()
const active = defineModel<Key>({ required: true })
const bar = useTemplateRef<HTMLElement>('bar')
const buttons = useTemplateRef<HTMLButtonElement[]>('buttons')

const buttonOf = (wanted: Key) => buttons.value?.[tabs.findIndex(({ key }) => key === wanted)]
/** On a narrow screen the row scrolls, so the open tab could be out of view. */
function showActive(): void {
  const button = buttonOf(active.value)
  if (!bar.value || !button) return
  const left = button.offsetLeft - bar.value.offsetLeft
  bar.value.scrollLeft = left - (bar.value.clientWidth - button.offsetWidth) / 2
}
onMounted(showActive)
watch(active, showActive, { flush: 'post' })

defineExpose({
  focus: (key: Key): void => {
    buttonOf(key)?.focus()
  },
})

/** Only moves the focus: opening every tab on the way would start its lookups, and some are billed. */
function onKey(event: KeyboardEvent, index: number): void {
  // With a modifier these are browser shortcuts, such as Alt+Left to go back.
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const last = tabs.length - 1
  const target = {
    ArrowRight: index === last ? 0 : index + 1,
    ArrowLeft: index === 0 ? last : index - 1,
    Home: 0,
    End: last,
  }[event.key]
  if (target === undefined) return
  event.preventDefault()
  buttons.value?.[target]?.focus()
}
</script>

<template>
  <div ref="bar" class="tabs" role="tablist" :aria-label="label">
    <button
      v-for="(tab, index) in tabs"
      :id="`tab-${tab.key}`"
      :key="tab.key"
      ref="buttons"
      type="button"
      role="tab"
      :aria-selected="tab.key === active"
      :aria-controls="`panel-${tab.key}`"
      :tabindex="tab.key === active ? 0 : -1"
      @click="active = tab.key"
      @keydown="onKey($event, index)"
    >
      {{ tab.label }}
    </button>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
button {
  flex: none;
  min-height: 38px;
  padding: 5px 14px;
  border: 1px solid var(--field-border);
  border-radius: 999px;
  background: var(--card);
  color: var(--soft);
  font-size: 15px;
  cursor: pointer;
}
button:hover {
  border-color: var(--ink);
}
button[aria-selected='true'] {
  border-color: var(--ink);
  background: var(--ink);
  color: #fff;
}
@media (max-width: 700px) {
  .tabs {
    flex-wrap: nowrap;
    padding: 4px;
    overflow-x: auto;
  }
}
</style>
