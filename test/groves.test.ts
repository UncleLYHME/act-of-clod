import assert from 'node:assert/strict'
import test from 'node:test'
import { Quaternion, Raycaster, Vector3 } from 'three'
import { HEIGHT, TALL } from '../src/game/stride.ts'
import { Batch } from '../src/gfx/batch.ts'
import { RAPIER, WALKABLE } from '../src/physics/physics.ts'
import { streetTree } from '../src/world/city/groves.ts'
import { tree } from '../src/world/city/outside.ts'
import { room } from './city-site.ts'

await RAPIER.init()

test('a street fir takes hits across its five skirts and leaves headroom under the lowest branches', t => {
  const { s, world } = room(t)
  const sizes = [.91, 1, 1.55]
  const trees = sizes.map((size, i) => tree(s, { x: i * 20, z: 0 }, 'fir', .83 * i, size))
  world.step()
  for (const [i, fir] of trees.entries()) {
    const size = sizes[i]!, x = fir.home.p.x
    const capsule = new RAPIER.Capsule(TALL / 2 - .29, .29)
    for (const sign of [-1, 1]) {
      const pos = new Vector3(x + sign * size, HEIGHT, 0)
      assert.ok(!world.intersectionWithShape(pos, new Quaternion(), capsule, undefined, WALKABLE))
    }
    for (const draft of [false, true]) {
      const b = new Batch()
      streetTree(b, draft, 'fir')
      const picture = b.mesh()
      picture.scale.setScalar(size)
      picture.position.copy(fir.home.p)
      picture.quaternion.copy(fir.home.q)
      picture.updateMatrixWorld()
      for (const y of [2.15, 3.56, 5.2, 6.61, 8.04]) for (const angle of [0, .68, 1.9, 4.2]) {
        const dir = new Vector3(Math.sin(angle), 0, Math.cos(angle))
        const from = new Vector3(x, y * size, 0).addScaledVector(dir, -6)
        const seen = new Raycaster(from, dir).intersectObject(picture)[0]
        const felt = world.castRay(new RAPIER.Ray(from, dir), 7, true)
        assert.ok(seen && felt && felt.collider.parent()!.handle === fir.body.handle, 'no fir at ' + [size, y, angle])
        const gap = (felt.timeOfImpact - seen.distance) / size
        assert.ok(gap > -.54 && gap < .32, 'fir crown missed by ' + gap + ' at ' + [size, y, angle])
      }
    }
  }
})

test('broadleaf crowns meet their trunks and take hits at both viewing distances', t => {
  const { s, world } = room(t)
  const samples = [['plane', [4.66, 6.42]], ['maple', [4.13, 5.36]], ['cherry', [3.54, 4.1]]] as const
  for (const [i, [kind, heights]] of samples.entries()) {
    const x = 20 * i
    const plant = tree(s, { x, z: 0 }, kind)
    world.step()
    for (const draft of [false, true]) {
      const b = new Batch()
      streetTree(b, draft, kind)
      const picture = b.mesh()
      picture.position.x = x
      picture.updateMatrixWorld()
      for (const y of heights) for (const sign of [-1, 1]) {
        const dir = new Vector3(sign, 0, 0), from = new Vector3(x - 6 * sign, y, 0)
        const seen = new Raycaster(from, dir).intersectObject(picture)[0]
        const felt = world.castRay(new RAPIER.Ray(from, dir), 6, true)
        const which = [kind, draft, y, sign].join()
        assert.ok(seen && felt && felt.collider.parent()!.handle === plant.body.handle, 'no leaves at ' + which)
        assert.ok(Math.abs(felt.timeOfImpact - seen.distance) < .55, 'wrong width at ' + which + ' by ' + (felt.timeOfImpact - seen.distance))
      }
      // The lower trunk should meet the foliage even in the distant view.
      for (let y = 2.5; y < heights[0]; y += .08) {
        const across = new Raycaster(new Vector3(x - 6, y, 0), new Vector3(1, 0, 0))
        assert.ok(across.intersectObject(picture).length, 'gap above trunk of ' + [kind, draft, y])
      }
    }
  }
})
