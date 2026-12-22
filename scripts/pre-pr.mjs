// The checks to run by hand before opening a PR. The commit hook covers lint, unit tests and build.
import { spawn } from 'node:child_process'

const run = (name, args) =>
  new Promise((resolve) => {
    let output = ''
    const child = spawn(process.execPath, args)
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    child.on('close', (code) => {
      console.log(`\n=== ${name}: ${code === 0 ? 'done' : 'FAILED'} ===\n${output}`)
      resolve(code === 0)
    })
  })

// The build rewrites .nuxt, which the mutation tests copy, so it goes first.
if (!(await run('build', ['node_modules/nuxt/bin/nuxt.mjs', 'generate']))) process.exit(1)
const passed = await Promise.all([
  run('PR size', ['scripts/pr-size.mjs']),
  run('mutation tests', ['tests/mutation/run-changed.mjs']),
  run('browser test', ['node_modules/@playwright/test/cli.js', 'test']),
])
process.exit(passed.every(Boolean) ? 0 : 1)
