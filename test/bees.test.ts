import assert from 'node:assert/strict'
import { test } from 'node:test'
import { InstancedMesh, Matrix4, Scene, Vector3 } from 'three'
import { Bees } from '../src/life/bees.ts'
import type { Switchboard } from '../src/life/switchboard.ts'
import type { Site } from '../src/world/context.ts'
import { BOARD } from '../src/world/rooms/hive.ts'
import type { Suite } from '../src/world/shell.ts'

function colony() {
  const scene = new Scene(), at = new Matrix4(), eye = new Vector3()
  const thing = { displaced: false, home: { p: new Vector3() } }
  const suite = { goods: [{ put: { key: 'bees' }, piece: 5, thing }] } as unknown as Suite
  const lights = { calm: false, glow: () => 1 } as unknown as Switchboard
  const goods = {
    visible: true,
    attachment(_id: number, _eye: Vector3, _far: number, out: Matrix4) {
      out.copy(at)
      return this.visible
    },
  }
  const bees = new Bees({ scene, goods } as unknown as Site, [suite])
  const [workers, wings] = scene.children
  assert.ok(workers instanceof InstancedMesh && wings instanceof InstancedMesh)
  const frame = (dt = 1 / 60) => {
    bees.draw(dt, eye, lights)
    assert.equal(wings.count, 2 * workers.count)
    return Array.from({ length: workers.count }, (_, i) => {
      const m = new Matrix4()
      workers.getMatrixAt(i, m)
      return new Vector3().setFromMatrixPosition(m)
    })
  }
  return { at, thing, frame, goods, lights }
}

function spaced(points: Vector3[]) {
  assert.equal(points.length, 6)
  for (const [i, p] of points.entries()) for (let j = 0; j < i; j++) {
    assert.ok(p.distanceTo(points[j]!) > .07, 'leave a body length between workers')
  }
}

test('each bee rests on the board and takes off again unless calm motion is on', () => {
  const { frame, lights, goods } = colony()
  const landed = new Set(), flown = new Set()
  let last = frame()
  for (let n = 0; n < 320; n++) {
    const now = frame()
    spaced(now)
    for (const [i, p] of now.entries()) {
      assert.ok(p.distanceTo(last[i]!) < .035 && p.y > BOARD)
      if (p.y < BOARD + .021 && p.equals(last[i]!)) landed.add(i)
      if (p.y > BOARD + .5) flown.add(i)
    }
    last = now
  }
  assert.equal(landed.size, 6)
  assert.equal(flown.size, 6)
  lights.calm = true
  assert.deepEqual(frame(.25), last)
  goods.visible = false
  assert.deepEqual(frame(), [])
})

test('a knock at any point in the lap scatters workers from the old board until reset', () => {
  const { at, thing, frame } = colony()
  for (let n = 0; n < 36; n++) {
    thing.displaced = false
    at.identity()
    const before = frame(.07)
    thing.displaced = true
    at.makeTranslation(4, 2, 3)
    for (let i = 0; i < 36; i++) {
      const now = frame()
      spaced(now)
      assert.ok(now.every(p => p.y < 2 && Math.abs(p.x) < .50), 'clear the lowest ceiling and nearest side wall')
      if (i === 0) assert.ok(now.every((p, j) => p.distanceTo(before[j]!) < .07))
    }
    assert.deepEqual(frame(.1), [])
    assert.deepEqual(frame(), [])
  }
})
