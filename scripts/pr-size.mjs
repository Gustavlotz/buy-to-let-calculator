// Warning only: lockfiles and tests do not count.
import { execFileSync } from 'node:child_process'

const TARGET = 200
const MAX = 400
const output = execFileSync(
  '/usr/bin/git',
  [
    'diff',
    '--numstat',
    'origin/main...HEAD',
    '--',
    '.',
    ':(exclude)package-lock.json',
    ':(exclude)tests/**',
    ':(exclude)e2e/**',
    ':(exclude)*.test.ts',
  ],
  { encoding: 'utf8' },
)
const changed = output
  .split('\n')
  .filter((line) => line && !line.startsWith('-'))
  .reduce((total, line) => {
    const [added, removed] = line.split('\t')
    return total + Number(added) + Number(removed)
  }, 0)
console.log(
  `PR size: ${changed} committed lines changed, without lockfiles and tests (aim for ${TARGET}).`,
)
if (changed > MAX) console.warn(`⚠ Over the ${MAX} line guideline. Consider splitting it.`)
