export default {
  rules: {
    'no-duplicate-selectors': true,
    'declaration-no-important': true,
  },
  overrides: [{ files: ['**/*.vue'], customSyntax: 'postcss-html' }],
}
