import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { makeRng } from '../src/core/math.ts'
import { shine, type Light } from '../src/gfx/lights.ts'
import { Switchboard } from '../src/life/switchboard.ts'
import type { Site } from '../src/world/context.ts'
import type { Suite } from '../src/world/shell.ts'

function room() {
  const at = new Vector3(), now: Light = { r: 1, g: 1, b: 1, lamp: 1 }
  const site = { rng: makeRng(8), lighting: {
    set(_: number, r: number, g: number, b: number, lamp: number) { Object.assign(now, { r, g, b, lamp }) },
    pool() {},
  } } as unknown as Site
  const suite = { at, spot: () => at, shop: true, goods: [], room: { decor: { room: 1 } } } as unknown as Suite
  const board = new Switchboard(site, [suite])
  const frames = (n: number) => { for (let i = 0; i < n; i++) board.update(1 / 60, at) }
  return { board, suite, now, frames }
}

test('a failing bulb dips without strobing the entire room', () => {
  const out: Light = { r: 0, g: 0, b: 0, lamp: 0 }
  for (const seed of [0, 2.71, 7.31, 12.9]) {
    let last = shine('dodgy', 0, seed, out).lamp, low = 1, high = 0
    for (let i = 1; i <= 720; i++) {
      const k = shine('dodgy', i / 60, seed, out).lamp
      assert.ok(Math.abs(last - k) < 0.04)
      low = Math.min(low, k)
      high = Math.max(high, k)
      last = k
    }
    assert.ok(low >= 0.63 && low < 0.8 && high === 1)
  }
})

test('nearby lights fade from rest at the same speed as active lights', () => {
  const { board, suite, frames, now } = room()
  frames(12)
  board.set(suite, 'off')
  frames(1)
  assert.ok(now.lamp > 0.65 && now.lamp < 0.75)
  frames(30)
  assert.equal(now.lamp, 0)
  board.set(suite, 'on')
  frames(30)
  assert.equal(now.lamp, 1)
})

test('calm lighting holds each effect steady and still responds to a power cut', () => {
  const { board, suite, frames, now } = room()
  board.calm = true
  for (const mood of ['telly', 'dodgy', 'candle', 'party', 'fire', 'torch'] as const) {
    board.set(suite, mood)
    frames(40)
    const held = { ...now }
    for (let i = 0; i < 120; i++) {
      frames(1)
      assert.deepEqual(now, held)
    }
  }
  board.outage(1)
  frames(40)
  assert.deepEqual(now, { r: 0, g: 0, b: 0, lamp: 0 })
  frames(60)
  assert.ok(now.r > 0)
})
