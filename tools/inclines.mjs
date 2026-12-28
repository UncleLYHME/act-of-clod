// Use the shoe matrices that actually draw the character. The centre of the
// walking capsule alone can be a whole stair away from the toe.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { WALKABLE } from '../src/physics/physics.ts'
import { HALL_END } from '../src/world/interiors.ts'
import { STUNT } from '../src/world/layout.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 760, height: 432 })
try {
  const { walks, pace, interruptions, lips, settled } = await page.evaluate(({ feet, hall, stunt }) => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const w = g.walker, trace = g.town.footprints, ray = trace.down, physics = g.physics
    const strike = trace.strike.bind(trace)
    let contact
    trace.strike = (p, yaw, kind, left) => {
      contact = left
      strike(p, yaw, kind, left)
    }
    const b = g.town.buildings.find(b => b.shell.well && !b.spec.base)
    const well = b.shell.well
    const stairs = (high = false) => b.to(well.x - .691, high ? 2.82 : .51, high ? -(hall + well.run + .75) : -hall + 1.268)
    const door = g.town.harbour.light.door.home.p
    const walks = []
    function walk(name, at, yaw, frames, { hz = 60, who = 'gary', run = false, street = false, retreat = 0 } = {}) {
      const wait = (n = 1) => step(n, 1 / hz, false)
      g.save.outfit = who
      g.tryOn({})
      g.play('roam')
      wait(8)
      g.stroll(new T.Vector3(...at), yaw, false, () => {})
      wait(Math.ceil(.7 * hz))
      if (run) input.press('ShiftLeft')
      if (retreat) {
        input.press('KeyS')
        wait(retreat)
        input.release('KeyS')
        wait(Math.round(hz * .41))
        if (w.pos.x < stunt.x - 3.7) throw Error('missed the flat approach')
      }
      input.press('KeyW')
      const below = (point) => {
        ray.origin.x = point.x
        ray.origin.z = point.z
        ray.origin.y = w.pos.y - .24
        const hit = physics.world.castRayAndGetNormal(ray, 1.44, true, undefined, feet, undefined, w.body,
          c => physics.ownerOf(c)?.kind === 'thing')
        if (!hit) throw Error(name + ' missed the floor')
        const thing = physics.ownerOf(hit.collider).thing
        const t = thing.spec.shapes[thing.colliders.indexOf(hit.collider)].treads
        let y = ray.origin.y - hit.timeOfImpact
        if (t) {
          const start = thing.home.p.y + t.bottom
          y = start + (Math.floor((y - start) / t.up) + .5) * t.up + t.lip
        } else if (street) y += .02
        return { y, t, on: street || hit.normal.y < .995 }
      }
      let hits = 0, lift = 0, jolt = 0
      const prev = [new T.Vector3(), new T.Vector3()]
      for (let frame = 0; frame < frames; frame++) {
        contact = undefined
        wait()
        if (!w.on) throw Error(name + ' fell over')
        for (const [j, part] of ['shinL', 'shinR'].entries()) {
          const shoe = g.doll.feet[part]
          shoe.updateWorldMatrix(true, false)
          const sole = z => new T.Vector3(0, -.071, z).applyMatrix4(shoe.matrixWorld)
          const ball = sole(.064)
          if (frame > 0) jolt = Math.max(jolt, prev[j].distanceTo(ball) * hz)
          prev[j].copy(ball)
          if (contact !== !j) continue
          const under = below(ball)
          if (!under.on) continue
          hits++
          lift = Math.max(lift, Math.abs(ball.y - under.y))
          if (!under.t) for (const z of [-.107, .207]) {
            const end = sole(z)
            lift = Math.max(lift, Math.abs(end.y - below(end).y))
          }
        }
      }
      input.release('KeyW')
      input.release('ShiftLeft')
      walks.push({ name, hits, mm: Math.round(1000 * lift), peak: +jolt.toFixed(2) })
    }
    g.setting({ time: 'day', weather: 'clear' })
    walk('road', [0, .11, 24.3], 0, 106, { street: true })
    walk('slipway up', [33.2, .145, -153.36], 0, 109)
    walk('slipway down', [33.2, 1.075, -159.52], Math.PI, 114)
    walk('takeoff', [stunt.x, .19, -43], 0, 221)
    walk('aisle', [stunt.x - 3.1, .13, stunt.lip - 5.5], -Math.PI / 2, 130)
    walk('return sprint', [stunt.x - 10.23, 1.42, stunt.lip - 5.5], -Math.PI / 2, 62, { run: true, retreat: 55 })
    walk('upstairs', stairs(), -b.spec.ry, 91)
    walk('downstairs', stairs(true), Math.PI - b.spec.ry, 90)
    walk('light', [door.x, door.y - 1.284, door.z + 1.11], 0, 186)
    walk('sprint up', stairs(), -b.spec.ry, 24, { hz: 30, who: 'nana', run: true })
    walk('sprint down', stairs(true), Math.PI - b.spec.ry, 95, { hz: 120, who: 'dusty', run: true })
    walk('spiral run', [door.x, door.y - 1.284, door.z + 1.11], 0, 214, { hz: 120, who: 'dusty', run: true })
    walk('short stride', stairs(), -b.spec.ry, 91, { who: 'unit' })
    // A render between simulation ticks must not lose half the stride.
    function cadence(hz) {
      g.save.outfit = 'gary'
      g.tryOn({})
      g.play('roam')
      const tick = n => step(n, 1 / hz, false)
      tick(8)
      g.stroll(new T.Vector3(stunt.x, .19, -43), 0, false, () => {})
      tick(Math.round(hz * .6))
      input.press('KeyW')
      let first, last
      for (let i = 0; i < hz * 4; i++) {
        tick(1)
        if (w.pos.z < -53.7) break
        if (w.pos.z < -48) {
          last = [w.pos.z, w.stride.phase]
          first ??= last
        }
      }
      input.release('KeyW')
      if (!first || first[0] - last[0] < 5) throw Error('short run at ' + hz)
      return (last[1] - first[1]) / (first[0] - last[0])
    }
    const pace = [120, 165, 240].map(cadence)
    const interruptions = ['KeyQ', 'Digit1', 'Space'].map(key => {
      g.play('roam')
      const wait = n => step(n, 1 / 60, false)
      wait(8)
      g.stroll(new T.Vector3(...stairs()), -b.spec.ry, false, () => {})
      wait(42)
      input.press('KeyW')
      wait(35)
      const height = () => g.ragdoll.limbs.pelvis.body.translation().y - w.pos.y
      let was = height(), peak = 0, active = false
      input.press(key)
      for (let i = 0; i < 30; i++) {
        wait(1)
        const h = height()
        peak = Math.max(peak, Math.abs(h - was))
        was = h
        active ||= !!(key === 'KeyQ' ? g.state.fling.foot.smack.reach : key === 'Space' ? !w.grounded : w.wish.pose)
      }
      input.release(key)
      input.release('KeyW')
      return [key, active, Math.round(1000 * peak)]
    })
    // Turn at the foot of the flight without stepping onto it. The
    // forward probe sweeps across the ramp and back off the other side.
    g.play('roam')
    step(8, 1 / 60, false)
    g.stroll(new T.Vector3(stunt.x - 9.38 + 2.353, .12, stunt.lip - 5.5), 0, false, () => {})
    step(42, 1 / 60, false)
    const startYaw = w.yaw
    let lastY, turn = 0, rise = 0
    input.press('KeyW')
    for (let i = 0; i < 37; ++i) {
      if (i === 8) { input.release('KeyW'); input.press('KeyS') }
      step(1, 1 / 60, false)
      const h = g.ragdoll.limbs.pelvis.body.translation().y - w.pos.y
      turn = Math.max(turn, Math.abs(w.yaw - startYaw))
      if (lastY !== undefined) rise = Math.max(rise, Math.abs(h - lastY))
      lastY = h
    }
    input.release('KeyS')
    interruptions.push(['turn', turn > 2.9, Math.round(rise * 1000)])
    // A solid steel nose for props and a continuous climb for the capsule.
    g.play('roam')
    step(8, 1 / 60, false)
    const apples = physics.things.filter(t => t.name === 'Windfall apple').slice(0, 7)
    const lips = []
    const prop = g.town.pitch.ball.colliders[0].collisionGroups()
    for (let i = 0; i < 7; i++) {
      ray.origin.x = stunt.x - 9.38 + 1.821 - i * 1.09 / 3 + .14
      ray.origin.z = stunt.lip - 5.5
      ray.origin.y = 2
      apples[i].appear(new T.Vector3(ray.origin.x - .05, .42 + .182 * (i + 1), ray.origin.z))
      for (const groups of [prop, (0x0002 << 16) | 1]) {
        const hit = physics.world.castRay(ray, 2.1, true, undefined, groups)
        lips.push(Math.round(1000 * (ray.origin.y - hit.timeOfImpact)) - 182 * (i + 1))
      }
    }
    step(82, 1 / 60, false)
    const settled = apples.map((a, i) => Math.round(1000 * (a.body.translation().y - a.spec.shapes[0].r)) - 182 * (i + 1))
    return { walks, pace, interruptions, lips, settled }
  }, { feet: WALKABLE, hall: HALL_END, stunt: STUNT })
  console.table(walks)
  console.log({ pace, interruptions, lips, settled })
  assert.ok(Math.max(...pace) / Math.min(...pace) < 1.02, 'feet slipped above 120 Hz')
  for (const [key, active, mm] of interruptions) assert.ok(active && mm < 98, key + ' interrupted the stride')
  assert.ok(settled.every(x => Math.abs(x) < 5), 'loose apples fell into the steps')
  assert.ok(lips.every(x => Math.abs(x) < 2), 'rigid body passes through steel')
  for (const walk of walks) {
    assert.ok(walk.hits >= 2, walk.name + ' too few audible contacts')
    assert.ok(walk.mm <= 30, walk.name + ' struck in midair')
    assert.ok(walk.peak < 26, walk.name + ' knee snapped')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
