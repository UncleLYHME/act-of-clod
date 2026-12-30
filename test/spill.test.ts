import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { MAX_PATCHES, Spill, type Patch } from '../src/world/fuel/spill.ts'

const point = (x: number, z = 0) => new THREE.Vector3(x, .17, z)
const lay = (fuel: Spill, x: number, z = 0) => {
  const patch = fuel.pour(point(x, z), 1 / 120)
  assert.ok(patch)
  return patch
}

test('a spark runs both ways, splits at crossings and stops at dry pavement', () => {
  const spread = (hz: number) => {
    const s = new Spill()
    const line = Array.from({ length: 31 }, (_, i) => lay(s, (i - 15) * .2))
    const branch = Array.from({ length: 10 }, (_, i) => lay(s, 0, (i + 1) * .2))
    const separate = lay(s, 0, 2.65)
    const start = s.nearest(point(.02), .7)
    assert.equal(start, line[15])
    assert.ok(s.light(start!))
    assert.ok(!s.light(start!), 'cannot restart a spark')
    const burnt: Patch[] = []
    for (let i = 0; i < hz * 4; i++) {
      s.step(1 / hz, p => burnt.push(p))
      if (i === Math.round(hz * .4)) {
        assert.ok(burnt.includes(line[12]!) && burnt.includes(line[18]!) && burnt.includes(branch[1]!))
        assert.ok(!burnt.includes(line[0]!) && !burnt.includes(branch[9]!), 'front jumped to the end')
      }
    }
    assert.equal(new Set(burnt).size, line.length + branch.length)
    assert.equal(burnt.length, line.length + branch.length)
    assert.equal(s.burning, false)
    assert.equal(s.nearest(point(0, 2.6), .5), separate)
    assert.equal(s.nearest(point(.01), .4), undefined)
    return burnt.map(p => p.lit)
  }
  assert.deepEqual(spread(30), spread(60))
  assert.deepEqual(spread(60), spread(120))
})

test('a spent patch cannot bridge later pours until fresh fuel lands on it', () => {
  const s = new Spill()
  const middle = lay(s, 0)
  s.light(middle)
  s.step(3, () => {})
  assert.ok(!s.light(middle))
  const left = lay(s, -.29), right = lay(s, .29)
  s.light(left)
  s.step(3, () => {})
  assert.equal(s.nearest(point(.29), .1), right)
  const fresh = lay(s, 0)
  s.light(fresh)
  const burnt: Patch[] = []
  s.step(3, p => burnt.push(p))
  assert.deepEqual(burnt, [fresh, right])
})

test('a stationary pour forms one pool, fresh fuel catches a live flame and the limit protects a burn', () => {
  const s = new Spill()
  const pool = lay(s, 0)
  const before = pool.radius
  for (let i = 0; i < 1200; i++) assert.equal(lay(s, .01), pool)
  assert.equal(s.patches.length, 1)
  assert.ok(pool.radius > before && pool.radius < .6)
  s.light(pool)
  s.step(.3, () => {})
  const fresh = lay(s, .48)
  for (let i = 1; i < MAX_PATCHES * 2; i++) lay(s, i * .7, 3)
  assert.equal(s.patches.length, MAX_PATCHES)
  assert.ok(s.patches.includes(pool) && s.patches.includes(fresh))
  const burnt: Patch[] = []
  s.step(.3, p => burnt.push(p))
  assert.deepEqual(burnt, [fresh])
  s.reset()
  assert.ok(!s.burning && s.patches.length === 0)
  assert.ok(!s.light(fresh))
  s.step(4, () => assert.fail('late ignition'))
})

test('pouring onto a live or approaching flame feeds one pool without crowding out other trails', () => {
  const s = new Spill()
  const separate = lay(s, 4)
  const start = lay(s, 0), next = lay(s, .24)
  const fired: Patch[] = []
  s.light(start, false)
  for (let i = 0; i < 360; i++) {
    s.step(1 / 120, p => fired.push(p))
    assert.equal(lay(s, .25), next)
  }
  assert.deepEqual(fired, [start, next])
  assert.ok(s.burning && !next.mine)
  assert.equal(s.patches.length, 3)
  assert.equal(s.nearest(point(4), .1), separate)
  assert.equal(s.nearest(point(.24), .1), undefined)
  s.step(2, () => assert.fail('one fire per pool'))
  assert.ok(!s.burning)
  assert.notEqual(lay(s, .24), next)
})

test('a wall blocks ignition, spread and the search for a reachable wet patch', () => {
  const s = new Spill((a, b) => a.x * b.x >= 0)
  const east = lay(s, .14)
  const west = lay(s, -.14)
  assert.equal(s.nearest(point(-.28), 1), west)
  assert.equal(s.nearest(point(.1).setY(3), 1), undefined)
  s.light(west)
  const burnt: Patch[] = []
  s.step(2, p => burnt.push(p))
  assert.deepEqual(burnt, [west])
  assert.equal(s.nearest(point(-.28), 1), undefined)
  assert.equal(s.nearest(point(.1), 1), east)
})

test('unattended spray leaves room for hand-painted trails, which can still catch fire', () => {
  const s = new Spill()
  const first = lay(s, 0)
  const samples = () => {
    for (let j = 1; j < 400; j++) {
      s.pour(point((j % 20) * .48, 1 + Math.floor(j / 20) * .48), .25, true)
    }
  }
  samples()
  assert.ok(s.patches.includes(first))
  assert.ok(s.patches.length < MAX_PATCHES)
  const second = lay(s, .22)
  s.target = s.patches.find(p => p.spray)
  assert.ok(s.target)
  samples()
  assert.ok(s.patches.includes(s.target))
  assert.ok(s.patches.includes(second))
  assert.ok(s.light(first))
  s.step(.28, () => {})
  assert.ok(second.started)
})

test('a long hand-poured trail still leaves a live jet somewhere to land and ignite', () => {
  for (const length of [112, MAX_PATCHES]) {
    const s = new Spill()
    const line = Array.from({ length }, (_, i) => lay(s, i * .2))
    s.target = line[0]
    const last = line.at(-1)!
    s.light(last)
    for (let i = 0; i < 210; i++) assert.ok(s.pour(point(i * .44, 2), .25, true))
    assert.ok(s.patches.length <= MAX_PATCHES)
    assert.ok(s.patches.includes(s.target!) && s.patches.includes(last))
    const wet = s.patches.filter(p => p.spray)
    assert.ok(wet.length >= 20)
    assert.ok(s.light(wet.at(-1)!))
    s.step(.01, () => {})
    assert.ok(wet.at(-1)!.started)
  }
})
