#!/usr/bin/env node

/**
 * The fixture gate.
 *
 * A GritQL pattern matches a syntactic shape that is not obvious from reading
 * it — `Date.now()` does not match a literal `Date.now()`, because an empty
 * argument list binds through a metavariable. A rule written from one example
 * catches that example and degrades silently when the code around it changes.
 *
 * So every rule ships a pair, named after it:
 *
 *   fixtures/fail/<rule>.ts   must produce that rule's diagnostic
 *   fixtures/pass/<rule>.ts   must produce none
 *
 * A rule whose verdict depends on where the file sits (`no-default-export`
 * judges only `src/`, and spares `src/i18n/`, tool configs and stories) uses a
 * folder instead —
 * `fixtures/{fail,pass}/<rule>/` — and every file in it is judged on its own:
 * each fail file must be caught, no pass file may be. One caught file in a
 * folder of four would otherwise prove only that one.
 *
 * Both sides are derived from the plugins directory, so adding a rule is
 * adding three files and nothing else.
 */

import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

const ROOT = resolve(import.meta.dirname, '..')
const FIXTURES = resolve(ROOT, 'fixtures')
// Biome is spawned with `cwd` set to the fixtures directory, so a relative
// override — which is what CI passes — resolves one level too deep and fails
// as ENOENT even though the binary installed fine. Anchor a path-shaped value
// to the package root; a bare name still goes through PATH.
const configuredBiome = process.env.BIOME ?? 'biome'
const BIOME = configuredBiome.includes('/')
  ? resolve(ROOT, configuredBiome)
  : configuredBiome

const rules = readdirSync(resolve(ROOT, 'plugins'))
  .filter((file) => file.endsWith('.grit'))
  .map((file) => file.replace('.grit', ''))
  .sort()

// The fixture config is generated from the plugins directory rather than
// maintained beside it. Keeping a second list is what silently stopped new
// rules from being loaded at all: the harness saw them, Biome did not.
writeFileSync(
  resolve(FIXTURES, 'biome.json'),
  `${JSON.stringify(
    {
      $schema: 'https://biomejs.dev/schemas/2.5.4/schema.json',
      javascript: { parser: { unsafeParameterDecoratorsEnabled: true } },
      linter: { enabled: true, rules: { recommended: false } },
      plugins: rules.map((rule) => `../plugins/${rule}.grit`),
    },
    null,
    '\t',
  )}\n`,
  'utf8',
)

// Both streams, whatever the exit code: Biome prints diagnostics to stderr, and
// a plugin that errors on a file says so there while exiting 0.
function lint(target) {
  const run = spawnSync(BIOME, ['lint', target], { cwd: FIXTURES, encoding: 'utf8' })
  const output = `${run.stdout ?? ''}${run.stderr ?? ''}`

  if (run.error || output.trim() === '') {
    throw new Error(`could not run '${BIOME}': ${run.error?.message ?? 'no output'}`)
  }

  return output
}

const problems = []

/** A plugin that stopped on a file (`<rule> errored: …`) proved nothing on it. */
function erroredOn(output, rule, file) {
  const errored = new RegExp(`${rule} errored: ([^\\n]*)`).exec(output)

  if (errored) {
    problems.push(`${rule}: the plugin errored on fixtures/${file} — ${errored[1].trim()}`)
  }
}

/**
 * A fixture file, or every .ts/.tsx file under a fixture folder. An empty
 * folder is a problem, not a vacuous pass: it proves nothing either way.
 */
function filesOf(target, rule) {
  const path = resolve(FIXTURES, target)

  if (!statSync(path).isDirectory()) {
    return [target]
  }

  const walk = (folder) =>
    readdirSync(resolve(FIXTURES, folder), { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? walk(`${folder}/${entry.name}`)
        : /\.tsx?$/.test(entry.name)
          ? [`${folder}/${entry.name}`]
          : [],
    )
  const files = walk(target).sort()

  if (files.length === 0) {
    problems.push(`${rule}: fixtures/${target}/ holds no .ts or .tsx file — an empty pair proves nothing`)
  }

  return files
}

for (const rule of rules) {
  // A rule about JSX needs a `.tsx` fixture, or the parser rejects the file
  // before any plugin sees it — and the failure reads as the rule misfiring.
  const candidates = (kind) =>
    [`${kind}/${rule}`, ...['ts', 'tsx'].map((extension) => `${kind}/${rule}.${extension}`)]
      .filter((file) => existsSync(resolve(FIXTURES, file)))
  const find = (kind) => candidates(kind)[0]

  // A folder beside a file of the same rule would silently shadow it.
  for (const kind of ['fail', 'pass']) {
    if (candidates(kind).length > 1) {
      problems.push(`${rule}: fixtures/${kind} holds both a folder and a file for it — keep one`)
    }
  }

  const failing = find('fail')
  const passing = find('pass')

  for (const [kind, file] of [['fail', failing], ['pass', passing]]) {
    if (!file) {
      problems.push(`${rule}: missing fixtures/${kind}/${rule}.ts (or .tsx)`)
    }
  }

  if (problems.some((problem) => problem.startsWith(`${rule}:`))) {
    continue
  }

  let compiles = true

  for (const file of filesOf(failing, rule)) {
    const caught = lint(file)

    if (caught.includes('Compile Error')) {
      problems.push(`${rule}: the plugin does not compile`)
      compiles = false
      break
    }

    if (!/×/.test(caught)) {
      problems.push(`${rule}: did not catch fixtures/${file}`)
    }

    erroredOn(caught, rule, file)
  }

  if (!compiles) {
    continue
  }

  for (const file of filesOf(passing, rule)) {
    const leaked = lint(file)

    // A plugin that errors on a file reports nothing there and Biome exits 0,
    // so a pass fixture would read as clean for the wrong reason.
    erroredOn(leaked, rule, file)

    if (/×/.test(leaked)) {
      // Naming the law that fired matters: the culprit is often a *different*
      // rule that is too loose, and "fired on the pass fixture" sends you to
      // read the wrong plugin.
      const laws = [...new Set([...leaked.matchAll(/×\s+([A-Z]{3}-[\w-]+):/g)].map((m) => m[1]))]

      problems.push(
        `${rule}: fixtures/${file} is not clean — ${laws.join(', ') || 'a rule'} fired on it`,
      )
    }
  }
}

if (problems.length > 0) {
  process.stdout.write(`\n✖ ${problems.length} fixture problem(s):\n`)
  for (const problem of problems) {
    process.stdout.write(`  ${problem}\n`)
  }
  process.stdout.write('\n')
  process.exitCode = 1
} else {
  process.stdout.write(
    `\n✓ ${rules.length} rule(s): each caught its own negative fixture, none fired on its positive one\n\n`,
  )
}
