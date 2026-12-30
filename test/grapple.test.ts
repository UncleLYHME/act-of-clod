import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { PerspectiveCamera, Quaternion, Vector3 } from 'three'
import { Ragdoll } from '../src/actor/ragdoll.ts'
import type { Controls } from '../src/core/input.ts'
import type { Fling } from '../src/game/fling.ts'
import { Grapple } from '../src/game/grapple.ts'
import { Pin, clearSpan, ledge, sight } from '../src/game/hook-point.ts'
import { mismatch, Tether } from '../src/game/tether.ts'
import { Walker, type Encounters, type Wish } from '../src/game/walker.ts'
import { Winch } from '../src/game/winch.ts'
import { Physics, RAPIER, STEP } from '../src/physics/physics.ts'
import { Thing, type ThingSpec } from '../src/physics/thing.ts'
import type { Fuses } from '../src/world/bangs.ts'

await RAPIER.init()
const UP = new Vector3(0, 1, 0), FRONT = new Vector3(0, 0, 1)
const still: Wish = { x: 0, z: 0, pose: null, jump: false, run: 0, suspended: true }

function street(t: TestContext) {
  const physics = new Physics(), { world } = physics
  world.timestep = STEP
  t.after(() => world.free())
  const block = (at: [number, number, number], half: [number, number, number], spec: Partial<ThingSpec> = {}) => {
    const thing = new Thing(physics, { name: 'Block', value: 300, nature: 'fixed', cover: 'building', at,
      shapes: [{ kind: 'box', half }], ...spec })
    physics.add(thing)
    return thing
  }
  const aim = (from: Vector3, at: Vector3) => {
    const lens = new PerspectiveCamera(60, 1.5, .05, 100)
    lens.position.copy(from)
    lens.lookAt(at)
    lens.updateMatrixWorld()
    const pin = sight(physics, lens)
    assert.ok(pin)
    return pin
  }
  const box = (x: number, mass = 15) => block([x, 2, 0], [.25, .25, .25], { nature: 'loose', mass })
  return { physics, world, block, aim, box }
}

test('a rotating load carries its own pin, and a reused body cannot inherit one', t => {
  const { physics, box, aim } = street(t)
  const load = box(0)
  physics.meet()
  const pin = aim(new Vector3(.1, 2, 3), load.home.p.clone().setX(.1))
  assert.ok(pin.thing === load)
  load.body.setRotation(new Quaternion().setFromAxisAngle(UP, Math.PI / 2), true)
  load.body.setTranslation({ x: 4, y: 2, z: 3 }, true)
  physics.world.propagateModifiedBodyPositionsToColliders()
  assert.ok(pin.follow())
  assert.ok(pin.at.distanceTo(new Vector3(4.25, 2, 2.9)) < .001)
  assert.ok(pin.out.distanceTo(new Vector3(1, 0, 0)) < .001)
  load.remove()
  load.appear(load.home.p)
  assert.equal(pin.follow(), false)
})

test('the visible pane stops a cast, a corner blocks the shoulder and a missing slab lets go', t => {
  const { physics, block, aim } = street(t)
  const building = block([0, 4, -8], [4, 4, 1], { shapes: [
    { kind: 'box', half: [4, 4, 1] }, { kind: 'box', half: [4, .1, 1], at: [0, 4.1, 0] },
  ] })
  const pane = block([0, 3, -3], [1, 2, .05], { nature: 'glass' })
  physics.meet()
  const from = new Vector3(0, 2, 0)
  assert.equal(aim(from, new Vector3(0, 4, -7)).thing, pane)
  const edge = aim(new Vector3(2, 8.1, 0), new Vector3(2, 8.1, -7))
  assert.equal(edge.thing, building)
  assert.ok(ledge(physics, edge))
  assert.ok(clearSpan(physics, new Vector3(2, 2, 0), edge))
  assert.equal(clearSpan(physics, new Vector3(-1, 1, 0), edge), false)
  building.colliders[1]!.setEnabled(false)
  assert.ok(building.body.isEnabled())
  assert.equal(edge.follow(), false)
})

test('reel onto a roof over a parapet through the ordinary walking controller', t => {
  const { physics, world, block, aim } = street(t)
  const fuses = { crossing: () => undefined } as unknown as Fuses
  const walker = new Walker(physics, new Ragdoll(physics), () => 'gary', fuses)
  block([0, -.15, 0], [12, .15, 18])
  const roof = block([0, 5, -12], [4, 5, 3])
  block([0, 10.22, -9.14], [4, .22, .14])
  walker.start(new Vector3(0, .02, 0), Math.PI, false)
  physics.meet()
  const winch = new Winch(physics, aim(new Vector3(0, 1.5, 0), new Vector3(0, 9.15, -9)))
  assert.ok(winch.climbing)
  let attached = true, crossed = false
  const meet: Encounters = {
    pull(h) {
      if (!attached) return false
      const result = winch.step(h, physics, walker, still, () => assert.fail('the building gave way'))
      assert.notEqual(result, 'snap')
      attached = result === 'pull'
      return attached
    },
    bump: () => 1, struck() {}, pass() {}, jumped() {}, fell() { assert.fail('uncontrolled fall') }, landed: () => 0,
  }
  for (let i = 0; i < 390; i++) {
    const before = walker.pos.clone()
    walker.want({ ...still, suspended: attached })
    walker.step(STEP, meet)
    world.step()
    assert.ok(before.distanceTo(walker.pos) < .22, 'no skipped collision sweep')
    if (!crossed && walker.pos.z < -9) {
      assert.ok(walker.pos.y > 11.28 && winch.bend, 'both feet clear of parapet')
      crossed = true
    }
  }
  assert.ok(!attached && crossed && walker.grounded)
  assert.ok(walker.underfoot === roof)
  assert.ok(walker.pos.z < -9.6 && Math.abs(walker.pos.y - 10.88) < .03)
})

test('a low ceiling prevents a vault and a new obstruction cuts a live pull', t => {
  const { physics, block, aim } = street(t)
  block([0, 4, -8], [4, 4, 1])
  block([0, 9.18, -8], [4, .1, 1.5])
  physics.meet()
  const pos = new Vector3(0, 1, 0), vel = new Vector3()
  const winch = new Winch(physics, aim(pos, new Vector3(0, 7.3, -7)))
  assert.equal(winch.climbing, false)
  const step = () => winch.step(STEP, physics, { pos, vel } as Walker, still, () => {})
  assert.equal(step(), 'pull')
  block([0, 4, -3.5], [2, 3, .2])
  physics.meet()
  const v = vel.clone()
  assert.equal(step(), 'snap')
  assert.deepEqual(vel, v)
})

test('a passer-by and a loose ball block a new shot but cannot sever a line already in use', t => {
  const { physics, block } = street(t)
  const wall = block([0, 3, -8], [5, 3, 1])
  const pin = new Pin(wall, new Vector3(0, 1.41, -7), FRONT)
  const me = { pos: new Vector3(0, 1, 0), vel: new Vector3() } as Walker
  const h = new Grapple({ w: { physics, walker: me, rig: { kick() {} }, particles: { burst() {} },
    sound: { play() {} } } } as unknown as Fling)
  const line = new Winch(physics, pin)
  h.active = true
  for (const person of [true, false]) {
    h.target = pin
    h.control({ use: 'KeyE' } as Controls)
    const passing = block([0, 1.41, -3], [.23, person ? .7 : .2, .23],
      person ? { cover: 'people', nature: 'moved' } : { nature: 'loose' })
    physics.meet()
    assert.equal(line.step(STEP, physics, me, still, () => {}), 'pull')
    for (let i = 0; i < 18; i++) h.step(STEP)
    assert.ok(h.first === pin && !h.shot)
    const camera = new PerspectiveCamera()
    camera.position.set(1.3, 1.41, 1)
    camera.lookAt(pin.at)
    camera.updateMatrixWorld()
    h.sight(camera)
    assert.equal(h.target, undefined, 'the hand cannot reach past the obstacle to cast again')
    h.control({ smack: true } as Controls)
    passing.remove()
  }
})

test('a pin aboard the same train adds no train speed to a swing or a pull', t => {
  const { physics, block, world } = street(t)
  const van = block([0, -.18, 0], [5, .18, 2], { nature: 'moved', cover: 'motor' })
  const cab = block([4, 1.6, 0], [.2, 1.6, 2], { nature: 'moved', cover: 'motor' })
  const walker = new Walker(physics, new Ragdoll(physics), () => 'gary', {} as Fuses)
  physics.meet()
  for (const t of [van, cab]) {
    t.before.set(6, 0, 0)
    t.body.setNextKinematicTranslation(t.home.p.clone().addScaledVector(t.before, STEP))
  }
  world.step()
  walker.carrier = van
  walker.pos.set(0, 2, 0)
  const pin = new Pin(cab, new Vector3(3.85, 2, 0), new Vector3(-1, 0, 0))
  const line = new Winch(physics, pin)
  const step = () => line.step(STEP, physics, walker, still, () => assert.fail('unbolted the train'))
  line.toggle(walker.pos)
  assert.equal(step(), 'pull')
  assert.ok(walker.vel.length() < .01, 'swing carried the rider twice')
  line.toggle(walker.pos)
  walker.pos.copy(pin.at).addScaledVector(pin.out, .68).setY(1.76)
  assert.equal(step(), 'pull')
  assert.ok(walker.vel.length() < .01, 'reeling overshot the anchor')
  walker.carrier = undefined
  assert.equal(step(), 'pull')
  assert.ok(walker.vel.x > .4, 'after stepping off, the same pin must pull forward')
})

test('a roundabout rail only has tangential speed once the rider leaves the plate', t => {
  const { physics, block, world } = street(t)
  const plate = block([0, 0, 0], [2, .1, 2], { nature: 'moved', pivot: true, grip: Infinity, shapes: [
    { kind: 'box', half: [2, .1, 2] }, { kind: 'box', half: [.05, .6, .05], at: [0, .7, 1.95] },
  ] })
  const turn = new Quaternion().setFromAxisAngle(UP, 3 * STEP)
  physics.meet()
  plate.body.setNextKinematicRotation(turn)
  world.step()
  const pin = new Pin(plate, new Vector3(0, 1.14, 1.9).applyQuaternion(turn),
    new Vector3(0, 0, -1).applyQuaternion(turn), plate.colliders[1]!)
  const side = new Vector3(-1.3, 1.14, .7).applyQuaternion(turn)
  const pos = side.clone(), vel = new Vector3()
  const me = { pos, vel, grounded: true, underfoot: plate as Thing | null, deckVelocity: plate.before }
  const line = new Winch(physics, pin)
  const step = () => line.step(STEP, physics, me as Walker, still, () => assert.fail('unbolted the plate'))
  line.toggle(pos)
  assert.equal(step(), 'pull')
  assert.ok(vel.length() < .01, 'a rotating rail dragged the stationary rider')
  line.toggle(pos)
  pos.copy(pin.at).addScaledVector(pin.out, 1.6)
  assert.equal(step(), 'pull')
  assert.ok(vel.dot(pin.out) < -.4 && vel.clone().cross(pin.out).length() < .01, 'pulled sideways')
  me.underfoot = null
  me.grounded = false
  pos.copy(side)
  vel.setScalar(0)
  line.toggle(pos)
  assert.equal(step(), 'pull')
  assert.ok(vel.x > .4, 'an airborne rider should feel the moving rail')
})

test('a hanging line holds the radius, preserves lateral motion and can resume winching', t => {
  const { physics, box, block } = street(t)
  const wall = block([0, 12, -.1], [8, 3, .1])
  const winch = new Winch(physics, new Pin(wall, new Vector3(0, 12, 0), FRONT))
  const pos = new Vector3(0, 4, 2), vel = new Vector3(7, 0, 0), me = { pos, vel } as Walker
  physics.meet()
  winch.toggle(pos)
  assert.ok(winch.swinging)
  const start = pos.distanceTo(winch.pin.at)
  for (let i = 0; i < 65; i++) {
    vel.y -= 14 * STEP
    assert.equal(winch.step(STEP, physics, me, still, () => {}), 'pull')
    pos.addScaledVector(vel, STEP)
    assert.ok(Math.abs(pos.distanceTo(winch.pin.at) - start) < .02)
  }
  assert.ok(pos.x > 3 && pos.y > 4.4 && vel.x > 4)
  winch.toggle(pos)
  assert.equal(winch.swinging, false)
  const load = box(1, .2)
  const light = new Winch(physics, new Pin(load, new Vector3(1, 2, .25), FRONT))
  light.toggle(pos)
  vel.set(0, 25, 0)
  light.step(STEP, physics, me, still, () => {})
  assert.ok(new Vector3().copy(load.body.linvel()).length() < 2, 'a loose can cannot hold a player up')
})

test('the motor stops at street level, hangs against a high wall and pulls a loose sign off it', t => {
  const { physics, block } = street(t)
  const wall = block([0, 6, -1], [6, 6, 1])
  const sign = block([3, 4, .11], [.4, .4, .1], { nature: 'bolted', grip: 20, mass: 8 })
  physics.meet()
  const pos = new Vector3(0, .88, .68), vel = new Vector3()
  const me = { pos, vel, grounded: true } as Walker
  const step = (pin: Pin) => new Winch(physics, pin).step(STEP, physics, me, still, p => assert.equal(p.thing, sign))
  assert.equal(step(new Pin(wall, new Vector3(0, .82, 0), FRONT)), 'land')
  assert.equal(step(new Pin(wall, new Vector3(0, 7, 0), FRONT)), 'pull')
  pos.set(0, 6.76, .68)
  me.grounded = false
  assert.equal(step(new Pin(wall, new Vector3(0, 7, 0), FRONT)), 'pull')
  pos.set(3, 1, 5)
  vel.set(0, 0, 0)
  assert.equal(step(new Pin(sign, new Vector3(3, 4, .21), FRONT)), 'pull')
  assert.equal(sign.state, 'loose')
  assert.ok(sign.body.linvel().z > -5 * vel.z && vel.z < 0)
})

test('a tether pulls unequally weighted objects together, pays once per load, and never pushes', t => {
  const { physics, world, box } = street(t)
  const light = box(-4, 5), heavy = box(4, 50)
  physics.meet()
  const a = new Pin(light, light.home.p, FRONT), b = new Pin(heavy, heavy.home.p, FRONT)
  const line = new Tether(a, b), hits: Thing[] = []
  const step = () => line.step(STEP, physics, pin => hits.push(pin.thing))
  assert.ok(step())
  const l = light.body.linvel().x, r = heavy.body.linvel().x
  assert.ok(l > 0 && r < 0 && Math.abs(l + r * 10) < .001)
  for (let i = 0; i < 32; i++) { world.step(); assert.ok(step()) }
  assert.ok(a.at.distanceTo(b.at) < 6.6)
  assert.deepEqual(hits.map(t => t.id), [light.id, heavy.id])
  light.body.setTranslation({ x: 3, y: 2, z: 0 }, true)
  world.propagateModifiedBodyPositionsToColliders()
  const before = light.body.linvel().x
  assert.ok(step())
  assert.equal(light.body.linvel().x, before)
  heavy.remove()
  assert.equal(step(), false)
})

test('invalid pairs stay put and a wall cutting between valid ends snaps the tether', t => {
  const { physics, block, box } = street(t)
  const a = box(-4), b = box(4)
  const left = new Pin(a, a.home.p, FRONT), right = new Pin(b, b.home.p, FRONT)
  const post = block([-6, 1, -1], [.3, 2, .3]), second = block([6, 1, -1], [.3, 2, .3])
  const peg = new Pin(post, new Vector3(-6, 1, -.7), FRONT)
  physics.meet()
  assert.match(mismatch(physics, left, left)!, /another/)
  assert.match(mismatch(physics, peg, new Pin(second, new Vector3(6, 1, -.7), FRONT))!, /fixed/)
  assert.equal(mismatch(physics, left, right), undefined)
  const line = new Tether(left, right)
  block([0, 2, 0], [.1, 2, 2])
  physics.meet()
  assert.match(mismatch(physics, left, right)!, /blocked/)
  assert.equal(line.step(STEP, physics, () => assert.fail('no tug through wall')), false)
  assert.ok(a.body.isSleeping() && b.body.isSleeping())
})

test('a moving anchor tows a breakaway prop and loses it on removal', t => {
  const { physics, block, world } = street(t)
  const tram = block([4, 1, 0], [1, 1, 2], { nature: 'moved', cover: 'motor', mass: 1500 })
  const sign = block([-4, 1, 0], [.2, .5, .1], { nature: 'bolted', grip: 18 })
  physics.meet()
  const a = new Pin(tram, new Vector3(3, 1, 0), new Vector3(-1, 0, 0))
  const b = new Pin(sign, new Vector3(-3.8, 1, 0), new Vector3(1, 0, 0))
  const rope = new Tether(a, b), claimed: number[] = []
  const step = () => rope.step(STEP, physics, pin => claimed.push(pin.thing.id))
  for (let i = 0; i < 40; i++) {
    tram.body.setNextKinematicTranslation({ x: 4, y: 1, z: i * .04 })
    assert.ok(step())
    world.step()
  }
  assert.ok(a.at.z > 1.4 && b.at.x > -2.5 && sign.body.isDynamic())
  assert.ok(tram.body.isKinematic() && tram.state === 'home')
  assert.deepEqual(claimed, [sign.id])
  tram.remove()
  assert.equal(step(), false)
})

test('shots take time, release on removal, and retire the oldest of three live cables', t => {
  const { physics, box } = street(t)
  const pos = new Vector3(0, 1.6, 4)
  const f = { w: { physics, walker: { pos }, rig: { kick() {} }, particles: { burst() {} }, sound: { play() {} } },
    blame: { on() {} }, first() {} } as unknown as Fling
  const h = new Grapple(f)
  h.active = true
  const shoot = (load: Thing) => {
    h.target = new Pin(load, load.home.p.clone().addScaledVector(FRONT, .25), FRONT)
    h.control({ use: 'KeyE' } as Controls)
    h.step(STEP)
    assert.ok(h.shot)
  }
  const finish = () => { for (let i = 0; i < 14; i++) h.step(STEP) }
  const lost = box(0)
  physics.meet()
  shoot(lost)
  lost.remove()
  finish()
  assert.equal(h.cue?.label, 'Line snapped')
  assert.ok(!h.first && !h.shot && !h.winch)
  const loads = [-4, -2, 0, 2].map(x => [box(x), box(x + 1)] as const)
  physics.meet()
  for (const [left, right] of loads) {
    shoot(left)
    finish()
    assert.ok(h.first && left.body.isSleeping())
    shoot(right)
    finish()
  }
  const ids = () => h.lines.map(line => line.a.thing.id)
  assert.deepEqual(ids(), loads.slice(1).map(([left]) => left.id))
  h.control({ kick: true } as Controls)
  h.stow()
  assert.ok(!h.cue)
  assert.deepEqual(ids(), loads.slice(1, 3).map(([left]) => left.id))
  h.unhook(loads[1]![1])
  assert.deepEqual(ids(), [loads[2]![0].id])
  h.finish()
  assert.equal(h.lines.length, 0)
})
