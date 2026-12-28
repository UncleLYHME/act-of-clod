import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { Circuit, PERCHES } from '../src/world/harbour/flight.ts'
import { BODY, Gull } from '../src/world/harbour/gull.ts'
import { DECK, LIGHT, WHARF } from '../src/world/harbour/chart.ts'

test('the wings clear the stone and the post, including on the first downstroke', () => {
  const bird = new Gull(), vertex = new Vector3()
  bird.rotation.order = 'YXZ'
  const skin = bird.children.find(c => c.renderOrder === 1) as import('three').Mesh
  const pos = skin.geometry.getAttribute('position')
  for (const i of PERCHES.keys()) {
    const f = new Circuit(i)
    for (let frame = 0; frame <= 360; frame++) {
      f.sample(frame / 360)
      if (f.at.y > DECK + 1.45) continue
      bird.position.copy(f.at)
      bird.rotation.y = f.yaw
      bird.pose(frame / 50, f.open, f.power, f.phase, f.bank, f.climb)
      bird.updateMatrixWorld(true)
      for (let j = 0; j < pos.count; j++) {
        vertex.fromBufferAttribute(pos, j).applyMatrix4(skin.matrixWorld)
        const over = Math.hypot(f.post.x - vertex.x, f.post.z - vertex.z) < .22
        assert.ok(vertex.y > (over ? f.post.y - BODY : DECK), 'wing clips the quay')
      }
    }
    assert.ok(f.open === 0 && f.at.distanceTo(f.post) < 1e-6)
  }
})

test('each flight stays clear of masts, the lighthouse and the ferry, including a go-around', () => {
  for (const i of PERCHES.keys()) for (const side of [1, -1]) {
    const f = new Circuit(i), last = f.at.clone(), yaw = f.yaw
    f.launch(side)
    f.sample(0)
    assert.ok(Math.cos(f.yaw - yaw) > .9999)
    f.sample(.05)
    assert.ok((f.at.x - f.post.x) * side > 0)
    for (const [a, b] of [[0, 1], [1, 1], [1, 0]] as const) for (let step = 0; step <= 300; step++) {
      f.sample(step / 300, a, b)
      assert.ok(f.at.distanceTo(last) < 15 * f.seconds / 300)
      last.copy(f.at)
      const { x, y, z } = f.at
      assert.ok(Math.abs(x) > 3 && Math.hypot(x - LIGHT.x, z - LIGHT.z) > LIGHT.base + .86)
      for (const e of [-1, 1]) for (const dock of [-166.94, -171.06, -176.94, -181.06]) {
        const dx = Math.abs(x) - (WHARF + e * 5.76)
        assert.ok(Math.hypot(Math.max(0, Math.abs(dx) - .51), z - dock, Math.max(0, y - 7.4)) > 1)
      }
    }
  }
})
