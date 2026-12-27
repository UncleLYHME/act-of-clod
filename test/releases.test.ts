import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { normalizePath, resolveConfig } from 'vite'
import { mergeSave, parseSave } from '../src/core/save.ts'
import { RELEASES, unread } from '../src/rules/releases.ts'

test('no version goes out without release notes', () => {
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(RELEASES[0].version, version.replace(/\.0$/, ''))
  assert.equal(new Set(RELEASES.map((r) => r.version)).size, RELEASES.length)
  assert.deepEqual(RELEASES.map((r) => r.date), RELEASES.map((r) => r.date).toSorted().toReversed(), 'newest first')
  for (const r of RELEASES) {
    assert.equal(new Date(r.date).toISOString().slice(0, 10), r.date)
    assert.ok(r.title && r.notes.length && r.notes.every((n) => n.text.endsWith('.')))
  }
})

test('Vite watches the version number during development', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const config = await resolveConfig({ root, envDir: false }, 'serve')
  assert.equal(config.define?.__VERSION__, JSON.stringify(RELEASES[0].version))
  assert.ok(config.configFileDependencies.includes(normalizePath(root + 'package.json')))
})

test('the dot is for people who have played before and not read the latest', () => {
  const { version } = RELEASES[0]
  assert.equal(unread('', 0), false)
  assert.equal(unread('', 3), true)
  assert.equal(unread(version, 3), false)
  assert.equal(parseSave('{"flings":3}').read, '')
  assert.equal(parseSave(JSON.stringify({ read: version })).read, version)
  assert.equal(parseSave('{"read":7}').read, '')
  // read in another tab
  const was = parseSave('{"flings":3}'), mine = parseSave('{"flings":3}'), theirs = parseSave(JSON.stringify({ flings: 3, read: version }))
  mergeSave(mine, was, theirs)
  assert.equal(mine.read, version)
})
