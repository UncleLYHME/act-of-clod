import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Triangle, Vector3 } from 'three'
import { shoe } from '../src/actor/leather.ts'
import { NoodleLimb } from '../src/actor/limbs.ts'
import { OUTFITS } from '../src/actor/outfits.ts'
import { LOOK } from '../src/gfx/surface.ts'

test('sleeves face outwards around the arm when it bends or turns', () => {
  const limb = new NoodleLimb(Array.from({ length: 11 }, (_, n) => ({
    t: n / 10, r: .065, color: 0xbab8ba, look: LOOK.matte,
  })))
  const g = limb.mesh.geometry, pos = g.getAttribute('position'), normals = g.getAttribute('normal')
  const face = new Triangle(), outside = new Vector3(), normal = new Vector3()
  for (const a of [0, .45, 1, 1.55]) {
    const side = new Vector3(Math.cos(a), 0, -Math.sin(a))
    const forearm = new Vector3(0, -.29, 0).applyAxisAngle(side, -a)
    limb.update(new Vector3(0, .26, 0), new Vector3(), forearm, side)
    for (let i = 0; i < g.index!.count; i += 3) {
      const k = g.index!.getX(i)
      face.setFromAttributeAndIndices(pos, k, g.index!.getX(i + 1), g.index!.getX(i + 2))
      face.getNormal(normal)
      outside.fromBufferAttribute(normals, k)
      assert.ok(normal.dot(outside) > .5, 'outside of sleeve culled')
    }
  }
})

test('all four pairs of shoes still fit the heel, toe and sole used to stand up', () => {
  for (const o of OUTFITS) {
    const foot = shoe(o), { min, max } = new Box3().setFromObject(foot)
    assert.ok(min.distanceTo(new Vector3(-.0825, -.071, -.11)) < .0001)
    assert.ok(Math.abs(max.z - .21) < .0001 && Math.abs(max.x - .0825) < .0001)
    const pos = foot.geometry.getAttribute('position')
    let back = false, front = false
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -.07) {
      if (pos.getZ(i) < -.1) back = true
      if (pos.getZ(i) > .2) front = true
    }
    assert.ok(back && front, 'heel or toe above contact plane')
  }
})
