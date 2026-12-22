/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Use the native <dialog> element instead of role="dialog" for accessibility across devices.',
    },
    schema: [],
    messages: {
      preferDialog: 'Use <dialog> instead of the "dialog" role for accessibility across devices.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()
    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement(node) {
        if (node.name === 'dialog') return
        const roleAttr = node.startTag.attributes.find(
          (attr) => !attr.directive && attr.key.name === 'role' && attr.value?.value === 'dialog',
        )
        if (roleAttr) context.report({ node: roleAttr, messageId: 'preferDialog' })
      },
    })
  },
}
