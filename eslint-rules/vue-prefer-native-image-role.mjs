/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Use <img> or <svg> instead of the img role for accessibility across all devices.',
    },
    schema: [],
    messages: {
      preferImage:
        'Use <img> or <svg> instead of the "img" role for accessibility across all devices.',
    },
  },
  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode()
    return sourceCode.parserServices.defineTemplateBodyVisitor({
      VElement(node) {
        if (node.name === 'img' || node.name === 'svg') return
        const roleAttr = node.startTag.attributes.find(
          (attr) => !attr.directive && attr.key.name === 'role' && attr.value?.value === 'img',
        )
        if (roleAttr) context.report({ node: roleAttr, messageId: 'preferImage' })
      },
    })
  },
}
