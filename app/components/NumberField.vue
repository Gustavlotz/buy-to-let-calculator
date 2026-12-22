<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { formatInput, parseNumber } from '../format'
import { checkNumber } from '../model/document'
import type { NumberLimits } from '../model/fields'

const props = defineProps<{
  label: string
  modelValue: number | null
  limits: NumberLimits
  hint?: string
  placeholder?: string
  /** A blank field is allowed and gives null. */
  optional?: boolean
  hideLabel?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

const id = useId()
const text = ref(formatInput(props.modelValue))

function check(value: number | null): string | null {
  if (value === null) return props.optional ? null : 'Enter a number'
  return checkNumber(value, props.limits)
}
const problem = computed(() => check(parseNumber(text.value)))

// Only a change from outside rewrites the text, so typing is never interrupted.
watch(
  () => props.modelValue,
  (value) => {
    if (parseNumber(text.value) !== value) text.value = formatInput(value)
  },
)

function onInput(event: Event): void {
  text.value = (event.target as HTMLInputElement).value
  const value = parseNumber(text.value)
  if (check(value) === null) emit('update:modelValue', value)
}
function onBlur(): void {
  if (!problem.value) text.value = formatInput(props.modelValue)
}
</script>

<template>
  <div class="field">
    <label :for="id" :class="{ 'sr-only': hideLabel }">{{ label }}</label>
    <div class="control" :class="{ invalid: problem }">
      <span v-if="limits.unit === 'R'" class="unit" aria-hidden="true">R</span>
      <input
        :id="id"
        :value="text"
        :inputmode="limits.min < 0 ? 'text' : 'decimal'"
        autocomplete="off"
        :placeholder="placeholder"
        :aria-invalid="!!problem"
        :aria-describedby="`${id}-note`"
        @input="onInput"
        @blur="onBlur"
      />
      <span v-if="limits.unit !== 'R'" class="unit">{{ limits.unit }}</span>
    </div>
    <p :id="`${id}-note`" class="note" :class="{ error: problem }">
      <template v-if="problem">
        {{ problem }}.
        <template v-if="modelValue !== null">Still using {{ formatInput(modelValue) }}.</template>
      </template>
      <template v-else>{{ hint }}</template>
    </p>
  </div>
</template>
