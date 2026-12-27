import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Euler, Quaternion, Vector3 } from 'three'
import { Tie } from '../src/actor/tie.ts'

// Measure the rendered fabric in shirt space. A world-space test would
// mistake the movement of the wearer for the swing of the tie.
function centre(tie: Tie, ring: number) {
  const pos = tie.mesh.geometry.getAttribute('position')
  const mid = new Vector3(), p = new Vector3()
  for (let i = 0; i < 8; i++) mid.add(p.fromBufferAttribute(pos, ring * 8 + i))
  return mid.divideScalar(8)
}

test('the tie stays fastened around turns, through falls and over a bandaged vest', () => {
  const tie = new Tie(0xcb3633), at = new Vector3(), rot = new Quaternion()
  for (let i = 0; i < 240; i++) {
    const t = i / 60, pad = i < 80 ? 0 : i < 160 ? .02 : .05
    at.set(5 * Math.sin(t), 2 + Math.sin(6 * t), 8 * t)
    rot.setFromEuler(new Euler(4 * t, Math.sin(t), t * 2))
    tie.update(at, rot, 1 / 60, pad)
    let p = centre(tie, 0)
    assert.ok(p.distanceTo(new Vector3(0, .213, .143 + pad)) < 1e-6)
    for (let j = 1; j <= 10; j++) {
      const next = centre(tie, j)
      assert.ok(Math.abs(next.distanceTo(p) - .044) < 1e-6, 'fabric stretched')
      assert.ok(next.z > p.z, 'folded through the shirt')
      p = next
    }
  }
  // Starting a fresh attempt must not inherit the previous crash.
  at.set(60, 0, 0)
  tie.update(at, rot.identity(), 0, 0)
  const fresh = new Tie(0xcb3633)
  fresh.update(at, rot, 0, 0)
  assert.deepEqual(centre(tie, 10), centre(fresh, 10))
})

test('the tip moves with the same stride at 30, 60 and 120 Hz', () => {
  function swing(hz: number) {
    const tie = new Tie(0xcb3633), at = new Vector3(), rot = new Quaternion()
    const frames: Vector3[] = []
    for (let i = 0; i < 3 * hz; i++) {
      const t = i / hz
      at.set(.09 * Math.sin(10 * t), 1.5 + .06 * Math.sin(20 * t), Math.min(12, 8 * t))
      rot.setFromEuler(new Euler(.18, .3 * Math.sin(10 * t), 0))
      tie.update(at, rot, 1 / hz, 0)
      if (i % (hz / 30) === 0 && t > .5) frames.push(centre(tie, 10))
    }
    assert.ok(Math.max(...frames.map(p => Math.abs(p.x))) > .025, 'rigid at a run')
    return frames
  }
  const base = swing(120)
  for (const hz of [30, 60]) {
    const trail = swing(hz)
    const mean = trail.reduce((sum, p, i) => sum + p.distanceTo(base[i]!), 0) / trail.length
    assert.ok(mean < .025, 'frame rate changed the motion by ' + mean + ' metres')
  }
})
