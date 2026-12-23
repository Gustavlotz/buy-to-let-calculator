<script setup lang="ts">
import { computed, ref } from 'vue'
import NumberField from './NumberField.vue'
import { localToday } from '../format'
import {
  CHECK_COST_LIMITS,
  CHECK_STATUSES,
  checklistInUse,
  isRuledOut,
  needsNote,
  type Check,
  type CheckKey,
} from '../model/checklist'
import type { Property } from '../model/document'
import { updateCheck } from '../model/store'

const { property, checkKey, label } = defineProps<{
  property: Property
  checkKey: CheckKey
  label: string
}>()

const check = computed(() => checklistInUse(property)[checkKey])
const ruledOut = computed(() => isRuledOut(property, checkKey))
const lacksNote = computed(() => needsNote(check.value))
const isOpen = ref(lacksNote.value)
const id = `check-${checkKey}`

const status = computed({
  get: () => check.value.status,
  set: (value) => {
    const checkedOn = value === 'unchecked' ? '' : check.value.checkedOn || localToday()
    updateCheck(property, checkKey, { status: value, checkedOn })
    isOpen.value = value !== 'unchecked'
  },
})
const textField = (field: 'note' | 'source' | 'checkedOn') =>
  computed({
    get: () => check.value[field],
    set: (value: string) => {
      const changes: Partial<Check> = { [field]: value }
      updateCheck(property, checkKey, changes)
    },
  })
const note = textField('note')
const source = textField('source')
const checkedOn = textField('checkedOn')

function onToggle(event: Event): void {
  isOpen.value = (event.target as HTMLDetailsElement).open
}
</script>

<template>
  <div class="item" role="group" :aria-labelledby="`${id}-label`">
    <div class="row">
      <label :id="`${id}-label`" :for="id">{{ label }}</label>
      <div class="control">
        <select :id="id" v-model="status" :disabled="ruledOut">
          <option v-for="(text, key) in CHECK_STATUSES" :key="key" :value="key">{{ text }}</option>
        </select>
      </div>
    </div>
    <p v-if="ruledOut" class="muted">{{ check.note }}</p>
    <details v-else :open="isOpen" @toggle="onToggle">
      <summary class="muted">
        {{ check.note || 'Details' }}<span class="sr-only"> for {{ label }}</span>
      </summary>
      <div class="fields">
        <div class="field wide">
          <label :for="`${id}-note`">Note</label>
          <div class="control" :class="{ invalid: lacksNote }">
            <textarea
              :id="`${id}-note`"
              v-model="note"
              rows="2"
              :aria-invalid="lacksNote"
              :aria-describedby="`${id}-problem`"
            />
          </div>
          <p :id="`${id}-problem`" class="note error">
            <template v-if="lacksNote">
              Say why it does not apply. Until then it counts as not checked.
            </template>
          </p>
        </div>
        <div class="field wide">
          <label :for="`${id}-source`">Source</label>
          <div class="control">
            <input :id="`${id}-source`" v-model="source" autocomplete="off" />
          </div>
        </div>
        <div class="field">
          <label :for="`${id}-date`">Date checked</label>
          <div class="control">
            <input :id="`${id}-date`" v-model="checkedOn" type="date" />
          </div>
        </div>
        <NumberField
          label="Cost, optional"
          :model-value="check.cost"
          :limits="CHECK_COST_LIMITS"
          optional
          @update:model-value="updateCheck(property, checkKey, { cost: $event })"
        />
      </div>
    </details>
  </div>
</template>

<style scoped>
.item {
  display: grid;
  gap: 4px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.row {
  display: grid;
  grid-template-columns: 1fr 160px;
  gap: 12px;
  align-items: center;
  font-size: 15px;
}
summary {
  overflow-wrap: anywhere;
}
.fields {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
  padding-top: 8px;
}
.wide {
  grid-column: 1 / -1;
}
</style>
