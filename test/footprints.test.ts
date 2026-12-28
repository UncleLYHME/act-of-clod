import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { TREAD } from '../src/audio/tread.ts'
import { Physics, RAPIER } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import { PRINT } from '../src/world/impressions.ts'
import { Soles } from '../src/actor/soles.ts'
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

test('a wet landing uses the contact patch of each pair of shoes', () => {
  const { trail, mesh, at, p } = rig()
  for (const name of ['springs', 'slippers', 'flippers', 'skates'] as const) {
    const soles = new Soles(name)
    const start = mesh.count
    trail.strike(p, 0, TREAD.snow, undefined, soles)
    trail.strike(p, 0, TREAD.wet, true, soles)
    assert.equal(mesh.count, start + 3)
    assert.equal(at(start)[10], 2 * PRINT[name] + 1)
    assert.equal(at(start + 1)[10], 2 * PRINT[name] + 1)
    assert.equal(at(start + 2)[10], 2 * PRINT[name])
    assert.ok(Math.abs(at(start)[14] - p.z - (name === 'springs' ? .042 : .05)) < .0001)
  }
})

test('both wheel tracks meet at a turning axle and break at a lift, jump, reset or moving deck', () => {
  const { trail, mesh, at, p } = rig(), skates = new Soles('skates')
  skates.glide = .9
  const sole = skates.pair[0], wheel = sole.wheel = { at: p, yaw: 0 }
  sole.pressure = .92
  const snow = () => trail.roll(skates, .12)
  snow()
  wheel.yaw = .19
  p.z += .253
  snow()
  p.x += .103
  p.z += .222
  wheel.yaw = .46
  snow()
  assert.equal(mesh.count, 2)
  const seam = mesh.geometry.getAttribute('angles')
  for (const sign of [-1, 1]) {
    function point(i: number, end: boolean) {
      const turn = end ? seam.getY(i) : seam.getX(i), m = at(i)
      const k = Math.hypot(m[4], m[6]), x = sign * .074
      return new THREE.Vector3(x * Math.cos(turn), .21 * (end ? 1 : -1) + x * Math.sin(turn) / k, 0)
        .applyMatrix4(new THREE.Matrix4().fromArray(m))
    }
    assert.ok(point(0, true).distanceTo(point(1, false)) < 1e-5)
  }
  sole.pressure = 0
  snow()
  p.z += .29
  sole.pressure = 1
  snow()
  assert.equal(mesh.count, 2)
  p.z += .24
  snow()
  assert.equal(mesh.count, 3)
  assert.equal(at(2)[10], 2 * PRINT.roll + 1)
  trail.roll(undefined, .12)
  p.z += .2
  snow()
  assert.equal(mesh.count, 3)
  p.z += 1.2
  snow()
  assert.equal(mesh.count, 3)
  trail.reset()
  p.z += .25
  snow()
  assert.equal(mesh.count, 0)
  p.z += .25
  trail.roll(skates, 1)
  assert.equal(mesh.count, 0)
  const platform = rig('moved')
  wheel.at = platform.p
  platform.trail.roll(skates, .12)
  platform.p.z += .32
  platform.trail.roll(skates, .12)
  assert.equal(platform.mesh.count, 0)
})

test('losing the bay under just the toe clears a mark spanning a join', () => {
  const { physics, trail, mesh, at, p } = rig()
  physics.add(new Thing(physics, {
    name: 'Second landing', nature: 'fixed', at: [0, -.1, 22], value: 0, cover: 'street',
    shapes: [{ kind: 'box', half: [3, .1, 4] }],
  }))
  physics.world.step()
  p.z = 17.32
  trail.strike(p, 0, TREAD.snow, false)
  p.z = 17.89
  trail.strike(p, 0, TREAD.snow, true)
  assert.equal(mesh.count, 2)
  assert.ok(at(1)[9] > 0)
  physics.things[1]!.colliders[0]!.setEnabled(false)
  trail.age(.02)
  assert.ok(at(0)[9] < 0)
  assert.equal(at(1)[9], 0)
})
