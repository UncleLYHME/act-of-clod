import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { Ragdoll } from '../src/actor/ragdoll.ts'
import { Walker, type Encounters } from '../src/game/walker.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing } from '../src/physics/thing.ts'
import type { Fuses } from '../src/world/bangs.ts'

await RAPIER.init()

// Run across the slope. At this height Rapier snaps the feet down before
// reporting a floor collision, so the heel probe must supply the new grade.
for (const bank of [false, true]) test('flip from ' + (bank ? 'a roof to a steep bank' : 'a bank to level pavement'), t => {
  const physics = new Physics(), { world } = physics
  t.after(() => world.free())
  const walker = new Walker(physics, new Ragdoll(physics), () => 'gary', {} as Fuses)
  const add = (name: string, x: number, y: number, steep: boolean): Thing => {
    const slab = new Thing(physics, {
      name, cover: 'building', nature: 'fixed', mass: 1000, value: 0, at: [x, y - .25, 0],
      shapes: [{ kind: 'box', half: [3, .25, 3], rx: steep ? .45 : 0 }],
    })
    physics.add(slab)
    return slab
  }
  add('Takeoff', -3, 5, !bank)
  const floor = add('Landing', 3, 0, bank)
  let landed = false, fell = false
  const meet: Encounters = {
    bump: () => 1, struck() {}, pass() {}, jumped() {},
    fell() { fell = true; walker.stop() },
    landed(on, speed) {
      if (speed > 10) {
        assert.ok(on === floor)
        landed = true
      }
      return 0
    },
  }
  walker.start(new Vector3(-1.1, 5.1, 0), Math.PI / 2, false)
  world.step()
  for (let n = -30; n < 300 && walker.on && !landed; n++) {
    if (n === 16) {
      assert.ok(walker.flips.ready)
      walker.flips.begin(false, walker.yaw)
    }
    walker.want({ x: n >= -12 ? 1 : 0, z: 0, run: 0, pose: null, jump: n === 0 })
    walker.step(STEP, meet)
    world.step()
  }
  assert.ok(landed)
  assert.equal(fell, bank)
  assert.equal(walker.flips.rolling, !bank)
})
