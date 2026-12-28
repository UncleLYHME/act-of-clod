import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene, Vector3 } from 'three'
import { BASIN_Z, WATER } from '../src/world/basin.ts'
import type { Site } from '../src/world/context.ts'
import { Spout } from '../src/world/spout.ts'

function fountain() {
  const chest = new Vector3(2, WATER, BASIN_Z), spray: number[] = [], sounds: string[] = [], marks: string[] = []
  const spout = new Spout({
    scene: new Scene(),
    events: {
      claimant: () => chest, pedestrian: () => null, mark: (name: string) => marks.push(name),
      reward() {}, updraught() {},
    },
    sound: { play: (name: string) => sounds.push(name) },
    particles: { burst: (kind: string, p: Vector3) => { if (kind === 'crumb') spray.push(p.y) } },
  } as unknown as Site)
  function tick(y: number, x = 2) {
    chest.set(x, WATER + y, BASIN_Z)
    spout.step(1 / 60)
  }
  const splashes = () => sounds.filter(s => s === 'splash').length
  return { spout, tick, spray, marks, splashes }
}

test('one splash for a fall into the fountain, even if the body rocks on the surface', () => {
  const { tick, spray, splashes, spout } = fountain()
  tick(1)
  for (let i = 0; i < 12; i++) {
    tick(.29)
    tick(.31)
  }
  assert.equal(splashes(), 1)
  assert.equal(spray.length, 1)
  tick(.95)
  tick(.18)
  assert.equal(splashes(), 2, 'a second plunge should sound')
  spout.reset()
  tick(.18)
  assert.equal(splashes(), 3, 'the next game starts dry')
})

test('the stone rim and the space below the basin stay dry', () => {
  const { tick, spray, splashes, spout } = fountain()
  tick(0, 4.4)
  tick(-1)
  assert.equal(splashes(), 0)
  assert.equal(spout.wade(new Vector3(4.4, WATER, BASIN_Z), 1), false)
  assert.equal(spout.wade(new Vector3(2, WATER + .3, BASIN_Z), 1), false)
  assert.equal(spout.wade(new Vector3(2, WATER - 1, BASIN_Z), 1), false)
  assert.equal(spray.length, 0)
  assert.equal(spout.wade(new Vector3(2, WATER - .07, BASIN_Z), 1), true)
  assert.equal(spray.length, 1)
})

test('entering during a high dive pays once and does not double the jet splash', () => {
  const { tick, splashes, marks, spout } = fountain()
  spout.salute(true)
  for (let i = 0; i < 25; i++) tick(9)
  tick(.18)
  tick(.15)
  assert.deepEqual(marks, ['plunge', 'geyser'])
  assert.equal(splashes(), 1)
  assert.equal(spout.highDive, false)
})

test('a quack leaves the geyser on its own clock and does not spend a dive', () => {
  const { tick, marks, spout } = fountain()
  for (let i = 0; i < 8 * 60; ++i) {
    if (i % 31 === 0) spout.squirt()
    tick(.6)
    assert.equal(spout.erupting, false)
  }
  assert.deepEqual(marks, [])
  for (let i = 0; i < 120; ++i) tick(.6)
  assert.deepEqual(marks, ['geyser'])
  spout.reset()
  spout.salute(true)
  spout.squirt()
  for (let i = 0; i < 25; i++) tick(.6)
  assert.deepEqual(marks, ['geyser', 'plunge', 'geyser'])
})
