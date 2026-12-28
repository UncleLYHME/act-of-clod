import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { DECK, LIGHT } from '../src/world/harbour/chart.ts'
import { ARC, GALLERY, followStair, incline, inLight, radial, START } from '../src/world/harbour/spiral.ts'

const centre = new Vector3(LIGHT.x, DECK + .88, LIGHT.z)

test('the gold line is walkable both ways around every turn without moving the body or changing stick pressure', () => {
  for (let i = 2; i <= 106; i++) {
    const a = START + ARC * i
    const pos = centre.clone().add(new Vector3(...radial(a, i / 6, 2.12)))
    const before = pos.clone()
    assert.ok(inLight(pos))
    for (const dir of [1, -1]) {
      const wish = { x: dir * .73 * Math.cos(a), z: -dir * .73 * Math.sin(a), run: 1 }
      const pitch = incline(pos, Math.atan2(wish.x, -wish.z))
      assert.ok(pitch && pitch * dir > (i < 4 ? .48 : .9), 'look along tread ' + i)
      const yaw = followStair(pos, wish, dir * .73)
      assert.ok(yaw !== undefined && Number.isFinite(yaw))
      assert.ok(Math.abs(Math.hypot(wish.x, wish.z) - .73) < .001)
      assert.ok((wish.x * Math.cos(a) - wish.z * Math.sin(a)) * dir > .729)
      assert.ok(wish.run > 0 && wish.run < .3)
      assert.deepEqual(pos, before)
    }
  }
})

test('walking outside, behind the stairs or around the gallery never grabs the controls', () => {
  const wish = { x: 0, z: -1, run: .62 }
  for (const [x, y, z] of [[0, 0, 4.28], [2.84, 0, -.77], [0, 18, -3.7], [1.92, 30, 0], [0, 0, 0]] as const) {
    assert.equal(followStair(centre.clone().add(new Vector3(x, y, z)), wish, 1), undefined)
    assert.deepEqual(wish, { x: 0, z: -1, run: .62 })
  }
  const mouth = new Vector3(LIGHT.x + 2.05, GALLERY + .88, LIGHT.z + .93)
  assert.equal(inLight(mouth), false)
  assert.equal(incline(mouth, 0), 0)
  assert.equal(incline(new Vector3(LIGHT.x + 4, GALLERY + .88, LIGHT.z), 0), null)
})
