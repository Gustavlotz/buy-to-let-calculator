import { ref } from 'vue'
import { emptyProperty, type Property } from './document'
import { addProperty } from './store'

/** The property being screened. It is not in the saved list until the owner saves it. */
export const draft = ref<Property>(emptyProperty())

export function clearDraft(): void {
  draft.value = emptyProperty()
}

/** Moves the draft to the saved list and returns its ID. */
export function saveDraft(): string {
  const id = addProperty(draft.value)
  clearDraft()
  return id
}

/** Opens a draft in the owner's email app. Only the owner can send it. */
export function agentEmailLink({ name }: Property): string {
  const subject = name.trim()
    ? `Rental figures for ${name.trim()}`
    : 'Rental figures for a property'
  const body = [
    'Hello',
    '',
    `I am looking at ${name.trim() || 'one of your properties'} as a rental investment. Could you please send me:`,
    '',
    '- Rent: the current or expected rent per month',
    '- Levies: the amount per month, and any special levies',
    '- Rates and taxes: the amount per month',
    '- Management fees: the monthly commission and the placement fee, whether they include VAT, and whether the placement fee is charged again each year',
    '',
    'Thank you',
  ].join('\r\n')
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
