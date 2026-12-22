<script setup lang="ts">
import { computed, useId } from 'vue'
import type { Assumptions } from '../calc/types'
import { formatInput } from '../format'
import type { Setting } from '../model/fields'
import NumberField from './NumberField.vue'

type Value = Assumptions[keyof Assumptions]

const props = defineProps<{
  setting: Setting
  /** Undefined only for an override that is not set. */
  value: Value | undefined
  /** The shared value. Giving it makes this an override that may be blank. */
  shared?: Value
  isPlaceholder?: boolean
}>()
const emit = defineEmits<{ change: [value: Value | undefined]; accept: [] }>()

const id = useId()
const isOverride = computed(() => props.shared !== undefined)
const options = computed(() => (props.setting.kind === 'choice' ? props.setting.options : []))
const labelOf = (value: Value | undefined) =>
  options.value.find((option) => option.value === value)?.label ?? ''
const selected = computed(() => options.value.findIndex((option) => option.value === props.value))

function onSelect(event: Event): void {
  emit('change', options.value[Number((event.target as HTMLSelectElement).value)]?.value as Value)
}
</script>

<template>
  <div class="setting" :class="{ changed: isOverride && value !== undefined }">
    <NumberField
      v-if="setting.kind === 'number'"
      :label="setting.label"
      :hint="setting.hint"
      :limits="setting"
      :model-value="(value as number | undefined) ?? null"
      :optional="isOverride"
      :placeholder="isOverride ? formatInput(shared as number) : undefined"
      @update:model-value="emit('change', $event ?? undefined)"
    />
    <div v-else class="field">
      <label :for="id">{{ setting.label }}</label>
      <div class="control">
        <select :id="id" :value="selected" @change="onSelect">
          <option v-if="isOverride" :value="-1">Shared: {{ labelOf(shared) }}</option>
          <option v-for="(option, index) in options" :key="index" :value="index">
            {{ option.label }}
          </option>
        </select>
      </div>
      <p class="note">{{ setting.hint }}</p>
    </div>
    <p v-if="isPlaceholder" class="placeholder-tag">
      <span>Placeholder</span>
      <button type="button" class="link" @click="emit('accept')">
        Accept<span class="sr-only"> {{ setting.label }}</span>
      </button>
    </p>
  </div>
</template>
