// Report-only mutation testing on the .ts files this branch changed against main.
// Pass file paths to test those instead. Vue files are skipped: Stryker fails on <script setup>.
import { execFileSync, spawnSync } from 'node:child_process'

const GIT = '/usr/bin/git'
const STRYKER_BIN = 'node_modules/@stryker-mutator/core/bin/stryker.js'
const git = (...args) => execFileSync(GIT, args, { encoding: 'utf8' }).trim()
// Delete this line with PRE_HOOKS_COMMIT in .githooks/lib/git-standards.sh, once PR #1 is merged.
const preHooksBase = git('branch', '--show-current') === 'chore/local-checks' && '7736894'
const base = process.env.MUTATION_BASE ?? (preHooksBase || 'origin/main')

const requested = process.argv.slice(2)
const candidates =
  requested.length > 0
    ? requested
    : git('diff', '--name-only', '--diff-filter=ACMR', git('merge-base', base, 'HEAD')).split('\n')
const files = candidates.filter(
  (file) =>
    /^app\/(calc|config|location|model)\/.*\.ts$|^app\/format\.ts$/.test(file) &&
    !/\.(test|d)\.ts$|\/(testData|types|tariffTypes)\.ts$/.test(file),
)

if (files.length === 0) {
  console.log(`No mutable .ts files changed against ${base}.`)
  process.exit(0)
}

console.log(`Mutating ${files.length} file(s):\n  ${files.join('\n  ')}`)
// Repeated --mutate flags keep only the last value, so the list is joined.
const result = spawnSync(process.execPath, [STRYKER_BIN, 'run', '--mutate', files.join(',')], {
  stdio: 'inherit',
})
process.exit(result.status ?? 1)
