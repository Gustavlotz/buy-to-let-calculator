// WHATWG autofill field names, https://html.spec.whatwg.org/multipage/common-input-patterns.html#autofilling-form-controls
const FIELD_NAMES = new Set([
  'name',
  'honorific-prefix',
  'given-name',
  'additional-name',
  'family-name',
  'honorific-suffix',
  'nickname',
  'email',
  'username',
  'new-password',
  'current-password',
  'one-time-code',
  'organization-title',
  'organization',
  'street-address',
  'address-line1',
  'address-line2',
  'address-line3',
  'address-level4',
  'address-level3',
  'address-level2',
  'address-level1',
  'country',
  'country-name',
  'postal-code',
  'cc-name',
  'cc-given-name',
  'cc-additional-name',
  'cc-family-name',
  'cc-number',
  'cc-exp',
  'cc-exp-month',
  'cc-exp-year',
  'cc-csc',
  'cc-type',
  'transaction-currency',
  'transaction-amount',
  'language',
  'bday',
  'bday-day',
  'bday-month',
  'bday-year',
  'sex',
  'tel',
  'tel-country-code',
  'tel-national',
  'tel-area-code',
  'tel-local',
  'tel-local-prefix',
  'tel-local-suffix',
  'tel-extension',
  'impp',
  'url',
  'photo',
  'webauthn',
])

const SCOPE_TOKENS = new Set(['shipping', 'billing'])
const CONTACT_TOKENS = new Set(['home', 'work', 'mobile', 'fax', 'pager'])
const TOGGLE_VALUES = new Set(['on', 'off'])

function isValidAutocomplete(value) {
  const tokens = value.trim().toLowerCase().split(/\s+/)
  if (tokens.length === 1 && TOGGLE_VALUES.has(tokens[0])) return true

  const field = tokens.at(-1)
  if (!FIELD_NAMES.has(field)) return false

  return tokens.slice(0, -1).every((token) => {
    return token.startsWith('section-') || SCOPE_TOKENS.has(token) || CONTACT_TOKENS.has(token)
  })
}

/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require the autocomplete attribute to use a valid WHATWG autofill token.',
    },
    schema: [],
    messages: {
      invalid:
        'Invalid autocomplete value "{{value}}". Use a WHATWG autofill token (e.g. "tel-local", "off") instead.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()
    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VAttribute(node) {
        if (node.directive || node.key.name !== 'autocomplete') return
        const value = node.value?.value
        if (typeof value !== 'string' || isValidAutocomplete(value)) return
        context.report({ node, messageId: 'invalid', data: { value } })
      },
    })
  },
}
