// Run the same offline checks from a local checkout or a GitHub Actions job.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const suites = new Map([
  ['game', [['tools/build.cjs', '--check'], ['tools/build-supplement.cjs', '--check'], ['--test']]],
  ['math', [['tools/build.cjs', '--check'], ['--test']]],
  ['render', [['tests/run.mjs']]],
  ['world', [['tests/run.mjs']]]
])
const selection = process.argv.slice(2)
if (selection.some(name => !suites.has(name))) {
  console.error('Usage: node tools/check.mjs [game] [math] [render] [world]')
  process.exit(2)
}

const failed = []
for (const name of selection.length ? new Set(selection) : suites.keys()) {
  const cwd = fileURLToPath(new URL('../20261226-fifth-' + name + '/', import.meta.url))
  for (const command of suites.get(name)) {
    const args = [...command]
    if (args[0] === '--test') {
      const files = readdirSync(cwd + 'tests').filter(f => f.endsWith('.test.cjs')).sort()
      if (!files.length) throw new Error('No test files in ' + name)
      args.push('--test-concurrency=3', ...files.map(f => 'tests/' + f))
    }
    console.log('\n[' + name + '] node ' + command.join(' '))
    const run = spawnSync(process.execPath, args, { cwd, stdio: 'inherit', windowsHide: true })
    if (run.error) throw run.error
    if (run.status !== 0) {
      failed.push(name)
      break
    }
  }
}
if (failed.length) {
  console.error('Failed checks: ' + failed.join(', '))
  process.exitCode = 1
} else {
  console.log('\nAll selected checks passed.')
}
