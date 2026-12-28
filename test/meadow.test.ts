import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import type { Site } from '../src/world/context.ts'
import type { Thing } from '../src/physics/thing.ts'
import { newRoad, reach } from '../src/world/layout.ts'
import { paved } from '../src/world/ground.ts'
import { nearest } from '../src/world/rail/line.ts'
import { EAST, SOUTH } from '../src/world/harbour/chart.ts'
import { Meadow } from '../src/world/meadow.ts'
import { verges } from '../src/world/verge.ts'

test('the meadow leaves roads, ramps, railway and tree roots clear', () => {
  const roots = [{ x: -61, z: 54 }, { x: 98.14, z: 10.1 }]
  const all = verges(roots)
  assert.ok(all.length > 1000 && [1, 2, 3].every(kind => all.some(p => p.bloom === kind)))
  for (const { x, z } of all) {
    assert.ok(reach(x, z) < 1 && !paved(x, z) && !newRoad(x, z))
    assert.ok(z > SOUTH + 5.32 || Math.abs(x) > EAST + 5.32)
    assert.ok(nearest(x, z).gap > 1.25)
    assert.ok(roots.every(p => Math.hypot(x - p.x, z - p.z) >= 1.15))
  }
})

test('a running step presses the stem and petals together without flipping them as the foot goes past', () => {
  const scene = new THREE.Scene(), meadow = new Meadow(scene, [])
  const [, grass, flowers] = scene.children as THREE.Mesh<THREE.InstancedBufferGeometry>[]
  const eye = new THREE.Vector3(-61, 2, 56), walker = { pos: eye.clone(), grounded: false }
  const site = { eye, time: 0, events: { pedestrian: () => walker } } as unknown as Site
  let car: Thing | null = null
  const draw = () => {
    site.time += 1 / 60
    meadow.draw(site, car, 0, false)
  }
  draw()
  const g = grass!.geometry, f = flowers!.geometry
  const stalk = g.getAttribute('stalk'), flower = f.getAttribute('stalk')
  const blades = g.getAttribute('bruise'), petals = f.getAttribute('bruise')
  assert.ok(f.instanceCount > 0)
  const x = flower.getX(0), z = flower.getY(0)
  const slot = Array.from({ length: g.instanceCount }, (_, i) => i).find(i => stalk.getX(i) === x && stalk.getY(i) === z)!
  assert.ok(slot >= 0)
  walker.pos.set(x, .88, z)
  draw()
  assert.ok(petals.getW(0) < 0, 'touch while airborne')
  walker.grounded = true
  let last = 0
  for (let i = 0; i < 13; ++i) {
    walker.pos.z = z + .6 - i / 10
    draw()
    assert.equal(blades.getZ(slot), petals.getZ(0))
    assert.equal(blades.getW(slot), petals.getW(0))
    const lean = petals.getZ(0)
    assert.ok(lean <= 0 && Math.abs(lean - last) < .32)
    last = lean
  }
  assert.ok(last < -.9)
  walker.grounded = false
  eye.set(0, 150, 0)
  draw()
  assert.equal(grass!.visible, false)
  eye.set(-61, 2, 56)
  draw()
  assert.ok(grass!.visible && petals.getZ(0) === last)
  meadow.reset()
  draw()
  assert.ok(petals.getW(0) < 0)
  // The front of a low car can reach the plant before the cabin does.
  const body = eye.clone().set(x + .22, 1.8, z + 1.65)
  car = { body: { translation: () => body, rotation: () => new THREE.Quaternion() } } as unknown as Thing
  draw()
  assert.ok(petals.getW(0) < 0)
  body.y = .6
  draw()
  assert.ok(petals.getW(0) > 0 && petals.getY(0) < 0)
})

test('cut flowers stay down through a camera change and grow back with the town', () => {
  const scene = new THREE.Scene(), meadow = new Meadow(scene, [])
  const [, grass, flowers] = scene.children as THREE.Mesh<THREE.InstancedBufferGeometry>[]
  const eye = new THREE.Vector3(-61, 2, 56)
  const site = { eye, time: 1, events: { pedestrian: () => null } } as unknown as Site
  const draw = () => meadow.draw(site, null, 0, false)
  draw()
  const g = grass!.geometry, f = flowers!.geometry, stalk = g.getAttribute('stalk')
  const flower = f.getAttribute('stalk'), count = f.instanceCount
  const x = flower.getX(0), z = flower.getY(0)
  const slot = Array.from({ length: g.instanceCount }, (_, i) => i).find(i => stalk.getX(i) === x && stalk.getY(i) === z)!
  const height = stalk.getZ(slot)
  eye.set(0, 102, 0)
  draw()
  const strip = meadow.mow(x, z, 0)
  assert.ok(strip > 0)
  assert.equal(meadow.mow(x, z, Math.PI), 0)
  assert.equal(meadow.clippings, strip)
  eye.set(-61, 2, 56)
  draw()
  assert.ok(f.instanceCount < count && stalk.getZ(slot) <= .228)
  meadow.reset()
  draw()
  assert.equal(meadow.clippings, 0)
  assert.equal(f.instanceCount, count)
  assert.equal(stalk.getZ(slot), height)
})

test('grazing folds the nearby stems and never counts towards Lawn patrol', () => {
  const scene = new THREE.Scene(), meadow = new Meadow(scene, [])
  const [, grass] = scene.children as THREE.Mesh<THREE.InstancedBufferGeometry>[]
  const eye = new THREE.Vector3(-41, 1.2, 43)
  const site = { eye, time: 1, events: { pedestrian: () => null } } as unknown as Site
  const at = new THREE.Vector3(-41 + 1.35 * Math.sin(1), .14, 43 + 1.35 * Math.cos(1))
  const dip = () => meadow.draw(site, null, 0, false, [at])
  dip()
  const g = grass!.geometry, tufts = g.getAttribute('stalk'), bent = g.getAttribute('bruise')
  let pressed = 0
  for (let i = 0; i < g.instanceCount; i++) {
    if (bent.getW(i) < 0) continue
    assert.ok(Math.hypot(tufts.getX(i) - at.x, tufts.getY(i) - at.z) < .31)
    pressed++
  }
  assert.ok(pressed && meadow.brushing(at.x, at.z))
  // A distant mouth must not reuse the slot of a different stem.
  eye.set(63, 2, 95)
  site.time = 2
  dip()
  for (let i = 0; i < g.instanceCount; i++) assert.ok(bent.getW(i) < 2)
  assert.equal(meadow.clippings, 0)
  assert.ok(meadow.mow(at.x, at.z, 0) >= pressed)
})
