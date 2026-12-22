import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Without hoistStatic: false, v8 reports static template lines as uncovered.
  plugins: [vue({ template: { compilerOptions: { hoistStatic: false } } })],
  test: {
    include: ['app/**/*.test.ts', 'tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reportsDirectory: 'coverage',
      reporter: ['text-summary', 'lcov'],
      include: ['app/**/*.{ts,vue}', '{modules,scripts,server}/**/*.ts'],
      exclude: [
        '**/*.test.ts',
        '**/*.d.ts',
        'app/calc/testData.ts',
        'app/calc/types.ts',
        'app/config/tariffTypes.ts',
        // These download as soon as they are imported, so tests cannot load them.
        'scripts/update-*.ts',
      ],
    },
  },
})
