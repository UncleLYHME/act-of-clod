import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { TREAD } from '../src/audio/tread.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import { Footprints } from '../src/world/footprints.ts'

await RAPIER.init()

function rig(kind: ThingSpec['nature'] = 'fixed', rx = 0) {
  const physics = new Physics(), scene = new THREE.Scene()
  physics.add(new Thing(physics, {
    name: 'Landing', nature: kind, at: [0, -.1, 14], value: 0, cover: 'street',
    shapes: [{ kind: 'box', half: [3, .1, 4], rx }],
  }))
  physics.world.step()
  const trail = new Footprints({ physics, scene })
  const mesh = scene.children[0] as THREE.InstancedMesh
  const at = (i: number) => {
    const m = new THREE.Matrix4()
    mesh.getMatrixAt(i, m)
    return m.elements
  }
  return { physics, trail, mesh, at, p: new THREE.Vector3(0, .07, 14) }
}

test('only the wet shoe leaves a print, turned and mirrored with the leg', () => {
  const { trail, mesh, at, p } = rig()
  trail.strike(p, 0, TREAD.pool, true)
  trail.strike(p, 0, TREAD.pavement, false)
  assert.equal(mesh.count, 0)
  trail.strike(p, Math.PI / 2, TREAD.pavement, true)
  assert.ok(Math.abs(at(0)[12] - .05) < .001 && Math.abs(at(0)[14] - 14) < .001)
  for (let i = 0; i < 30; i++) {
    trail.age(.23)
    trail.strike(p, 0, TREAD.pavement, true)
  }
  assert.ok(mesh.count >= 3 && mesh.count <= 7 && at(1)[9] < at(0)[9])
  trail.strike(p, Math.PI, TREAD.wet)
  const l = at(mesh.count - 2), r = at(mesh.count - 1)
  assert.ok(l[9] > 0 && r[9] < 0 && r[12] > l[12])
  trail.age(12)
  assert.equal(mesh.count, 0)
  assert.ok(!mesh.visible)
})

test('the whole toe and heel have support on a ramp, never in midair or on a moving floor', () => {
  const angle = Math.atan(.4)
  const { trail, mesh, at, p } = rig('fixed', angle)
  p.y = .23
  trail.strike(p, 0, TREAD.snow, true)
  assert.equal(mesh.count, 1)
  assert.ok(Math.abs(at(0)[5] + .4) < .001)
  assert.equal(at(0)[10], 1)
  p.x = 2.982
  trail.strike(p, 0, TREAD.snow, false)
  assert.equal(mesh.count, 1)
  p.x = 0
  p.y = .98
  trail.strike(p, 0, TREAD.snow, true)
  assert.equal(mesh.count, 1)
  const boat = rig('moved')
  boat.trail.strike(boat.p, 0, TREAD.wet)
  assert.equal(boat.mesh.count, 0)
})

test('a long walk reuses the pool, leaving a fresh pair of dry soles on retry', () => {
  const { trail, mesh, at, p } = rig()
  for (let i = 0; i < 300; i++) {
    trail.strike(p, i / 2, TREAD.snow, !!(i % 2))
    trail.age(.1)
  }
  assert.equal(mesh.count, mesh.instanceMatrix.count)
  assert.ok(at(299 % mesh.count)[8] > 29)
  trail.strike(p, 0, TREAD.pool)
  trail.reset()
  trail.strike(p, 0, TREAD.pavement)
  assert.equal(mesh.count, 0)
  assert.ok(!mesh.visible)
})

test('removing a roof section erases its marks before the next picture', () => {
  const { trail, mesh, at, p, physics } = rig()
  trail.strike(p, 0, TREAD.snow, true)
  const floor = physics.things[0]!.colliders[0]!
  trail.age(.1)
  assert.ok(at(0)[9] > 0)
  const before = mesh.instanceMatrix.version
  floor.setEnabled(false)
  trail.age(.016)
  assert.equal(at(0)[9], 0)
  assert.ok(mesh.instanceMatrix.version > before)
  floor.setEnabled(true)
  trail.age(.016)
  assert.equal(at(0)[9], 0)
})
