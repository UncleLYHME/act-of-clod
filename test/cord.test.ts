import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Matrix4, Vector3 } from 'three'
import { Cord, rail } from '../src/world/cord.ts'

// Read the drawn spans too. A physical line can fall while a pooled
// copy stays at the old height until the next change of view.
test('a torn clothesline hangs by one end, drops completely and resets', () => {
  for (const hz of [60, 120]) for (const side of [-1, 1]) {
    const cord = new Cord([-1, 0, 1])
    const path = () => {
      cord.draw()
      const links = cord.children[0] as import('three').InstancedMesh
      const m = new Matrix4(), p = new Vector3()
      return Array.from({ length: links.count }, (_, i) => {
        links.getMatrixAt(i, m)
        return p.setFromMatrixPosition(m).clone()
      })
    }
    const before = path()
    const high = (a: Vector3[]) => a[side === -1 ? a.length - 1 : 0]!.y
    const low = (a: Vector3[]) => a[side === -1 ? 0 : a.length - 1]!.y
    assert.ok(cord.taut && Math.abs(low(before) - rail(2.875)) < .001)
    cord.release(side)
    assert.equal(cord.taut, false)
    for (let i = 0; i < 4 * hz; i++) cord.step(1 / hz)
    assert.ok(low(path()) < .07 && high(path()) > 2.19)
    cord.release(-side)
    for (let i = 0; i < 4 * hz; i++) cord.step(1 / hz)
    assert.ok(path().every(p => p.y > 0 && p.y < .091))
    cord.reset()
    assert.deepEqual(path(), before)
    assert.ok(cord.taut)
  }
})

test('a falling line follows game time through hit stop and recovery', () => {
  const run = (parts: [number, number][]) => {
    const cord = new Cord([-1, 0, 1])
    cord.release(-1)
    for (const [steps, speed] of parts) for (let i = 0; i < steps; i++) cord.step(speed / 120)
    cord.draw()
    return (cord.children[0] as import('three').InstancedMesh).instanceMatrix.array
  }
  const start: [number, number] = [24, 1]
  assert.deepEqual(run([start, [100, .03]]), run([[27, 1]]))
  assert.deepEqual(run([start, [100, .03], [50, .22], [12, 2]]), run([[62, 1]]))
})
