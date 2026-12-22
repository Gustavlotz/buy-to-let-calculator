import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const [repoRoot, lcovPath, thresholdArg, mergeBase, gitBin, ...files] = process.argv.slice(2)
const threshold = Number(thresholdArg)

// Parse lcov.info once: per file, a line-hits map, a per-line list of branch-taken counts,
// and an ordered function list. FN:/FNDA: records aren't correlated by name (Vue SFC compiled
// handler names collide across unrelated functions, e.g. multiple
// "onClick._cache.<computed>..." at different lines) — they're emitted as two parallel,
// equal-length, same-order lists per file, so functions[i] pairs FN #i with FNDA #i positionally.
const records = new Map()
{
  let file = null
  let lines = null
  let branches = null
  let fnLines = null
  let functions = null
  for (const line of readFileSync(lcovPath, 'utf8').split('\n')) {
    if (line.startsWith('SF:')) {
      file = line.slice(3)
      lines = new Map()
      branches = new Map()
      fnLines = []
      functions = []
    } else if (line.startsWith('DA:')) {
      const [ln, hits] = line.slice(3).split(',')
      lines.set(Number(ln), Number(hits))
    } else if (line.startsWith('BRDA:')) {
      const [ln, , , taken] = line.slice(5).split(',')
      const key = Number(ln)
      const arr = branches.get(key) ?? []
      arr.push(taken === '-' ? 0 : Number(taken))
      branches.set(key, arr)
    } else if (line.startsWith('FN:')) {
      const [ln] = line.slice(3).split(',')
      fnLines.push(Number(ln))
    } else if (line.startsWith('FNDA:')) {
      const [hits] = line.slice(5).split(',')
      const idx = functions.length
      functions.push({ line: fnLines[idx], hits: Number(hits) })
    } else if (line === 'end_of_record') {
      records.set(file, { lines, branches, functions })
    }
  }
}

// Added-line numbers per file between mergeBase and the index (what's about to be committed).
// The diff has no path limit, because a path limit makes git report a rename as a new file.
const addedLines = new Map()
{
  const diff = execFileSync(
    gitBin,
    [
      '-c',
      'core.quotepath=false',
      'diff',
      '--cached',
      '--find-renames',
      '--unified=0',
      '--no-color',
      '--no-ext-diff',
      '--src-prefix=a/',
      '--dst-prefix=b/',
      mergeBase,
    ],
    { cwd: repoRoot, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  )
  let inHeader = false
  let added = new Set()
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      inHeader = true
    } else if (inHeader && line.startsWith('+++ b/')) {
      added = new Set()
      addedLines.set(line.slice('+++ b/'.length).replace(/\t$/, ''), added)
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line)
    if (!hunk) continue
    inHeader = false
    const start = Number(hunk[1])
    const count = Number(hunk[2] ?? 1)
    for (let ln = start; ln < start + count; ln += 1) added.add(ln)
  }
}

// The gate is one blended ratio across the whole PR, not a per-file minimum.
let grandLinesTotal = 0
let grandLinesCovered = 0
let grandBranchesTotal = 0
let grandBranchesCovered = 0
const perFile = []

for (const file of files) {
  const added = addedLines.get(file)
  if (!added?.size) continue // e.g. a pure rename or deletion-only change

  const entry = records.get(file)
  if (!entry) {
    console.log(`  (${file}: excluded from coverage, skipping)`)
    continue
  }

  let linesTotal = 0
  let linesCovered = 0
  let branchesTotal = 0
  let branchesCovered = 0
  for (const ln of added) {
    if (entry.lines.has(ln)) {
      linesTotal += 1
      if (entry.lines.get(ln) > 0) linesCovered += 1
    }
    const br = entry.branches.get(ln)
    if (br) {
      branchesTotal += br.length
      branchesCovered += br.filter((taken) => taken > 0).length
    }
  }

  // No instrumented lines in the diff (e.g. only comments/types changed) — nothing to ratchet.
  if (linesTotal === 0) continue

  // Whole-file function coverage (not scoped to added lines — a Vue SFC's compiler-generated
  // per-binding event handlers are numerous and fine-grained, so scoping this to just the new
  // lines flags plenty of legitimately-untested individual handler slots as false positives).
  // Zero functions ever called anywhere in the file, despite its lines/branches executing, is
  // the fingerprint of *incidental* coverage — the module merely got loaded/rendered as a side
  // effect (an async-component race, a shallow-mounted stub that didn't stub reliably, a
  // barrel import, etc.) rather than a test actually driving it. That can pass here yet still
  // be non-deterministic — whether the side effect happens at all can depend on timing or a
  // warm module cache, so it may not reproduce in a cold run even though
  // it passed on this machine.
  const fileFnTotal = entry.functions.length
  const fileFnCovered = entry.functions.filter((fn) => fn.hits > 0).length

  // A second sign of the same problem: a sizeable new template that recorded no branches at all.
  // Scoped to .vue only: plain .ts files legitimately go branch-free far more often (a
  // straight data-mapping function, a constants file), so this check there would be noisy.
  const suspiciouslyBranchFree = file.endsWith('.vue') && branchesTotal === 0 && linesTotal >= 15

  perFile.push({
    file,
    linesTotal,
    linesCovered,
    branchesTotal,
    branchesCovered,
    fileFnTotal,
    fileFnCovered,
    suspiciouslyBranchFree,
  })
  grandLinesTotal += linesTotal
  grandLinesCovered += linesCovered
  grandBranchesTotal += branchesTotal
  grandBranchesCovered += branchesCovered
}

if (grandLinesTotal + grandBranchesTotal === 0) process.exit(0)

// Formula: (covered lines + covered conditions) / (lines + conditions to cover).
const toCover = grandLinesTotal + grandBranchesTotal
const covered = grandLinesCovered + grandBranchesCovered
const pct = (covered / toCover) * 100

// Flag suspected incidental coverage regardless of whether the blended ratio above passes —
// a file's new lines can clear the 80% bar while nothing in it was ever meaningfully exercised.
// This doesn't fail the commit: it's a heuristic (not a determinism check — two runs could
// both land on the lucky side), and a few files genuinely have zero functions or branches
// (pure type/constant files). But it's worth a loud, visible nudge to double check with a
// real, interaction-driven test rather than trust a single green run.
const suspect = perFile.filter(
  (f) => (f.fileFnTotal > 0 && f.fileFnCovered === 0) || f.suspiciouslyBranchFree,
)
if (suspect.length > 0) {
  console.log('  ⚠ Possible incidental coverage — new code executed, but either no function')
  console.log('    anywhere in the file was ever called, or a sizeable template diff recorded')
  console.log('    zero branches at all. That can happen without a real test (e.g. a module')
  console.log("    loaded as a side effect, an async component race a shallow-mount stub didn't")
  console.log('    catch), and may not reproduce in a cold run even though')
  console.log('    it passes here on a warm local cache. Verify with a test that interacts with')
  console.log(
    "    the code, not just one that renders/imports it, if this file's result surprises you:",
  )
  for (const f of suspect) {
    const reasons = []
    if (f.fileFnTotal > 0 && f.fileFnCovered === 0) {
      reasons.push(`0/${f.fileFnTotal} functions called`)
    }
    if (f.suspiciouslyBranchFree) reasons.push(`0 branches recorded over ${f.linesTotal} new lines`)
    console.log(`      · ${f.file}: ${reasons.join(', ')}`)
  }
  console.log('')
}

if (pct < threshold) {
  for (const f of perFile) {
    const fileToCover = f.linesTotal + f.branchesTotal
    const fileCovered = f.linesCovered + f.branchesCovered
    const filePct = (fileCovered / fileToCover) * 100
    console.log(
      `  ${filePct < threshold ? '✗' : '·'} ${f.file}: ${filePct.toFixed(1)}% — ` +
        `${f.linesCovered}/${f.linesTotal} lines, ${f.branchesCovered}/${f.branchesTotal} branches`,
    )
  }
  console.log('')
  console.log(
    `  ✗ ${pct.toFixed(1)}% coverage on new code across this PR's touched files ` +
      `(needs ≥${threshold}%) — ${covered}/${toCover}`,
  )
  console.log('')
  console.log(`  New/changed lines in files you're touching need ≥${threshold}% coverage,`)
  console.log('  blending line and branch coverage into one figure. Add')
  console.log('  tests for the gaps above, or move genuinely untestable lines out of scope')
  console.log('  (see vitest.config.ts coverage.exclude) rather than lowering this threshold.')
  process.exit(1)
}
