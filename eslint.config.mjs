import withNuxt from './.nuxt/eslint.config.mjs'
import eslintConfigPrettier from 'eslint-config-prettier'
import vitest from 'eslint-plugin-vitest'
import regexp from 'eslint-plugin-regexp'
import unicorn from 'eslint-plugin-unicorn'
import sonarjs from 'eslint-plugin-sonarjs'
import playwright from 'eslint-plugin-playwright'
import vuejsAccessibility from 'eslint-plugin-vuejs-accessibility'
import validAutocomplete from './eslint-rules/vue-valid-autocomplete.mjs'

const repoPlugin = {
  rules: {
    'valid-autocomplete': validAutocomplete,
  },
}

// Exported so eslint.typed.config.mjs can add type-aware rules to the same blocks.
export const projectConfigs = [
  {
    name: 'project/ignores',
    ignores: [
      '.nuxt/**',
      '.output/**',
      'dist/**',
      'coverage/**',
      'node_modules/**',
      '.claude/**',
      'reports/**',
      'playwright-report/**',
      'test-results/**',
      '.stryker-tmp/**',
    ],
  },
  {
    name: 'project/vitest',
    files: ['**/*.{test,spec}.{js,ts,jsx,tsx}'],
    plugins: {
      vitest,
      sonarjs,
    },
    languageOptions: {
      globals: {
        ...vitest.environments.env.globals,
      },
    },
    rules: {
      ...vitest.configs.recommended.rules,
      'vitest/expect-expect': ['error', { assertFunctionNames: ['expect', 'expect*'] }],
      'vitest/prefer-to-have-length': 'error',
      'sonarjs/no-empty-test-file': 'error',
    },
  },
  {
    name: 'project/rules',
    plugins: {
      regexp,
      unicorn,
      sonarjs,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/unified-signatures': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/max-params': ['error', { max: 7 }],
      'nuxt/prefer-import-meta': 'warn',
      'unicorn/prefer-at': 'error',
      'unicorn/prefer-number-properties': 'error',
      'unicorn/prefer-node-protocol': 'off',
      'unicorn/prefer-includes': 'error',
      'unicorn/no-useless-spread': 'error',
      'unicorn/prefer-set-has': 'error',
      'unicorn/no-useless-fallback-in-spread': 'error',
      'unicorn/prefer-string-raw': 'error',
      'unicorn/prefer-string-starts-ends-with': 'error',
      'unicorn/prefer-export-from': 'error',
      'unicorn/prefer-code-point': 'error',
      'unicorn/dom-node-dataset': 'error',
      'unicorn/no-array-callback-reference': 'error',
      'regexp/no-super-linear-backtracking': 'error',
      'sonarjs/cognitive-complexity': 'error',
      'sonarjs/super-linear-regex': 'error',
      'sonarjs/no-identical-functions': 'error',
      'sonarjs/no-all-duplicated-branches': 'error',
      'sonarjs/no-unenclosed-multiline-block': 'error',
      'sonarjs/no-nested-conditional': 'error',
      'sonarjs/no-nested-assignment': 'error',
      'sonarjs/use-type-alias': 'error',
      'sonarjs/no-nested-template-literals': 'error',
      'sonarjs/no-unused-collection': 'error',
      'sonarjs/no-fixed-wait-in-tests': 'error',
      'sonarjs/no-skipped-tests': 'error',
      'sonarjs/parameterized-tests': 'error',
      'sonarjs/no-os-command-from-path': 'error',
      'sonarjs/no-misleading-array-reverse': 'error',
      'sonarjs/no-inverted-boolean-check': 'error',
      'sonarjs/todo-tag': 'error',
      'import/no-duplicates': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "UnaryExpression[operator='void'][argument.type=/^(Identifier|MemberExpression)$/]",
          message:
            'void on a bare identifier/property has no effect — remove it. If a parameter is intentionally unused, prefix it with `_` instead.',
        },
        {
          selector:
            "BinaryExpression[left.type='UnaryExpression'][left.operator='typeof'][left.argument.type='MemberExpression'][right.value='undefined']",
          message:
            'Compare the property to undefined directly (`x.y === undefined`) instead of `typeof x.y === "undefined"`.',
        },
        {
          selector: String.raw`VariableDeclarator > Literal[regex.pattern=/^[\w -]+\$$/]`,
          message:
            'A regex constant that only matches a literal suffix — use String#endsWith with a string constant instead.',
        },
        {
          selector: String.raw`VariableDeclarator > Literal[regex.pattern=/^\^[\w -]+$/]`,
          message:
            'A regex constant that only matches a literal prefix — use String#startsWith with a string constant instead.',
        },
      ],
    },
  },
  {
    name: 'project/e2e-playwright-rules',
    files: ['e2e/**/*.ts'],
    plugins: {
      playwright,
    },
    rules: {
      'playwright/no-networkidle': 'error',
    },
  },
  {
    name: 'project/vue-label-association',
    files: ['**/*.vue'],
    plugins: {
      'vuejs-accessibility': vuejsAccessibility,
    },
    rules: {
      'vuejs-accessibility/label-has-for': ['error', { required: { some: ['nesting', 'id'] } }],
    },
  },
  {
    name: 'project/vue-a11y-status',
    files: ['**/*.vue'],
    rules: {
      'vue/html-button-has-type': 'error',
      'vue/no-restricted-static-attribute': [
        'error',
        {
          key: 'role',
          value: 'status',
          message: 'Use <output> instead of role="status" for accessibility.',
        },
        {
          key: 'role',
          value: 'button',
          message: 'Use a real <button> instead of role="button" on a non-button element.',
        },
        {
          key: 'role',
          value: 'separator',
          element: 'span',
          message: 'Use <hr> instead of role="separator" on a span.',
        },
        {
          key: 'role',
          value: 'listbox',
          message: 'Use <select>/<datalist>, or a <ul> of <button>s, instead of role="listbox".',
        },
        {
          key: 'role',
          value: 'option',
          message: 'Use <option>, or a <button> inside an <li>, instead of role="option".',
        },
        {
          key: 'role',
          value: 'list',
          message: 'Use <ul>, <ol>, or <menu> instead of role="list".',
        },
        {
          key: 'role',
          value: 'listitem',
          message: 'Use <li> instead of role="listitem".',
        },
      ],
    },
  },
  {
    name: 'project/vue-valid-autocomplete',
    files: ['**/*.vue'],
    plugins: {
      repo: repoPlugin,
    },
    rules: {
      'repo/valid-autocomplete': 'error',
    },
  },
  {
    name: 'project/no-await-in-loop',
    files: ['app/**/*.ts', 'app/**/*.vue'],
    rules: { 'no-await-in-loop': 'error' },
  },
]

export default withNuxt(...projectConfigs, eslintConfigPrettier)
