// Type-aware lint. The pre-commit hook runs it on staged files.
import { configs } from './.nuxt/eslint.config.mjs'
import eslintConfigPrettier from 'eslint-config-prettier'
import tsPlugin from '@typescript-eslint/eslint-plugin'
import tsParser from '@typescript-eslint/parser'
import vueParser from 'vue-eslint-parser'
import sonarjs from 'eslint-plugin-sonarjs'
import unicorn from 'eslint-plugin-unicorn'
import vueA11y from 'eslint-plugin-vuejs-accessibility'
import { projectConfigs } from './eslint.config.mjs'
import preferNativeDialog from './eslint-rules/vue-prefer-native-dialog.mjs'
import preferNativeImageRole from './eslint-rules/vue-prefer-native-image-role.mjs'

function rulesFromConfigs(...configLists) {
  return configLists.flat().reduce((acc, config) => ({ ...acc, ...config.rules }), {})
}

// Take recommended a11y rules without spreading that config's parser (it would
// replace vue-eslint-parser + typescript-eslint).
const vueA11yRecommendedRules = vueA11y.configs['flat/recommended'][1].rules

const typeCheckedRules = {
  ...rulesFromConfigs(
    tsPlugin.configs['flat/recommended-type-checked-only'],
    tsPlugin.configs['flat/strict-type-checked-only'],
  ),
  '@typescript-eslint/no-base-to-string': ['error', { checkUnknown: true }],
  '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
  '@typescript-eslint/no-redundant-type-constituents': 'error',
  'sonarjs/redundant-type-aliases': 'error',
  'sonarjs/no-nested-functions': 'error',
  'sonarjs/regex-complexity': 'error',
  'sonarjs/no-alphabetical-sort': 'error',
  'sonarjs/no-redundant-optional': 'error',
  'sonarjs/void-use': 'error',
  'sonarjs/no-selector-parameter': 'error',
  // S2819 — postMessage needs a target origin, and a message listener must check event.origin.
  'sonarjs/post-message': 'error',
  '@typescript-eslint/prefer-readonly': 'error',
  '@typescript-eslint/prefer-optional-chain': 'error',
  '@typescript-eslint/prefer-regexp-exec': 'error',
  // S7741 — `typeof x === 'undefined'` on a property or local is noisier than `x === undefined`.
  // Global identifiers (`window`, `document`, …) stay on `typeof` unless checkGlobalVariables is on.
  'unicorn/no-typeof-undefined': 'error',
  'unicorn/prefer-string-replace-all': 'error',
  // String `||` is allowed: treating an empty string as missing is intentional.
  '@typescript-eslint/prefer-nullish-coalescing': [
    'error',
    {
      ignoreConditionalTests: true,
      ignoreMixedLogicalExpressions: true,
      ignorePrimitives: { string: true },
    },
  ],
}

const plugins = { '@typescript-eslint': tsPlugin, sonarjs, unicorn }

// Not withNuxt: it also writes .nuxt/eslint-typegen.d.ts, and the hook runs both lints at once.
export default configs.clone().append(
  ...projectConfigs,
  {
    name: 'project/type-checked',
    files: [
      'app/**/*.ts',
      'modules/**/*.ts',
      'scripts/**/*.ts',
      'server/**/*.ts',
      'nuxt.config.ts',
    ],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        projectService: false,
        project: [
          './.nuxt/tsconfig.app.json',
          './.nuxt/tsconfig.node.json',
          './.nuxt/tsconfig.server.json',
        ],
        extraFileExtensions: ['.vue'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins,
    rules: typeCheckedRules,
  },
  {
    // Outside the Nuxt tsconfigs, so they have one of their own.
    name: 'project/type-checked-tests-and-tools',
    files: ['e2e/**/*.ts', 'tests/**/*.ts', 'playwright.config.ts', 'vitest.config.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        projectService: false,
        project: ['./tsconfig.tools.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins,
    rules: typeCheckedRules,
  },
  {
    name: 'project/type-checked-vue',
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tsParser,
        extraFileExtensions: ['.vue'],
        sourceType: 'module',
        project: ['./.nuxt/tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      ...plugins,
      'vuejs-accessibility': vueA11y,
      local: {
        rules: {
          'prefer-native-dialog': preferNativeDialog,
          'prefer-native-image-role': preferNativeImageRole,
        },
      },
    },
    rules: {
      ...typeCheckedRules,
      ...vueA11yRecommendedRules,
      'vuejs-accessibility/label-has-for': ['error', { required: { some: ['nesting', 'id'] } }],
      'local/prefer-native-dialog': 'error',
      'local/prefer-native-image-role': 'error',
    },
  },
  eslintConfigPrettier,
)
