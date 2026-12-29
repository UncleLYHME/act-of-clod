// Use the published street directions, including an actual walk across
// the two ground-floor suites and a drive from the starting parking bay.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { DECK, EAST, QUAY, NORTH, SOUTH } from '../src/world/harbour/chart.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  const result = await page.evaluate(({ height, edge, bank, farBank, ramp }) => {
    const { game: g, step, input, THREE, camera } = clod
    const { guide, town, walker, physics } = g
    const tick = (n = 1) => step(n, 1 / 60, false)
    const tap = key => { input.press(key); input.release(key); tick() }
    const need = (ok, why) => { if (!ok) throw Error(why) }
    const stop = symbol => guide.places.find(p => p.symbol === symbol)
    const start = () => {
      bot.clean()
      g.setting({ mode: 'roam', weather: 'clear', time: 'day' })
      g.play('roam')
      tick(12)
    }
    start()
    const tailor = guide.addresses.find(a => a.name === 'Suits You')
    const garden = stop('garden')
    const trig = a => Math.atan2(Math.sin(a), Math.cos(a))
    const gap = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
    const people = new walker.shape.constructor(.39, .29)
    const car = new walker.shape.constructor(.01, .985)
    const still = { x: 0, y: 0, z: 0, w: 1 }
    let scanned = 0, segments = 0
    const elevation = p => height * Math.max(0, 1 - Math.max(0, p.z - bank, farBank - p.z, Math.abs(p.x) - edge) / ramp)
    // Sweep the outdoor parts of each line against the real colliders.
    // Doorways and ferry crossings have their own traversal tests.
    const sweep = (a, b, stop) => {
      if (b.by === 'hall' || b.by === 'ferry' || gap(a, b) < .01) return
      // A trip to the yard walks up the southern apron, across the
      // flat corner and down the east apron. Sweep each grade separately.
      if (Math.min(a.z, b.z) < bank + ramp) {
        for (const [axis, q] of [['z', bank + ramp], ['z', bank], ['z', farBank], ['z', farBank - ramp], ['x', edge], ['x', -edge],
          ['x', edge + ramp], ['x', -edge - ramp]]) {
          if ((a[axis] - q) * (b[axis] - q) >= 0) continue
          const t = (q - a[axis]) / (b[axis] - a[axis])
          const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, by: b.by, [axis]: q }
          sweep(a, p, stop)
          sweep(p, b, stop)
          return
        }
      }
      const driving = b.by === 'drive'
      const from = { x: a.x, z: a.z, y: (driving ? 1.21 : 1.01) + elevation(a) }
      const delta = { x: b.x - a.x, z: b.z - a.z, y: elevation(b) - elevation(a) }
      const hit = physics.world.castShape(from, still, delta, driving ? car : people, 0, 1, true, undefined, undefined, undefined, undefined, c => {
        const o = physics.ownerOf(c)
        if (c.isSensor() || o?.kind !== 'thing' || o.thing === g.state.fling.foot.drive.car) return false
        const { spec } = o.thing
        if (spec.offstage || spec.nature === 'moved') return false
        const shape = spec.shapes[o.thing.colliders.indexOf(c)]
        return !shape?.treads
      })
      if (hit) throw Error([stop.name, b.by, a.x, a.z, b.x, b.z, physics.ownerOf(hit.collider).thing.name].join(' '))
      segments++
    }
    const survey = () => {
      for (const destination of [...guide.addresses, ...guide.places, guide.garage]) {
        guide.pin(destination)
        const trail = guide.trail
        need(trail?.legs.length, 'no path to ' + destination.name)
        need(gap(guide.door(destination), trail.legs.at(-1)) < (guide.driveUp && guide.gear ? 4.25 : 2.4), 'wrong entrance ' + destination.name)
        let previous = guide.at
        for (const leg of trail.legs) {
          sweep(previous, leg, destination)
          previous = leg
        }
        scanned++
      }
    }
    survey()
    guide.pin(garden)
    const meters = guide.trail.metres
    need(guide.trail.via?.shop.name === tailor.name && meters < 40, 'missing shortcut')
    const through = tailor.floors[0].rooms.find(r => r.through)
    through.lost = true
    need(guide.trail.via?.shop.name !== tailor.name && guide.trail.metres > meters, 'through a destroyed room')
    through.lost = false
    guide.pin(garden)
    const walk = back => {
      const rooms = new Set(), doors = new Set(), grips = new Set()
      const point = new THREE.Vector3(), last = camera.position.clone()
      let hall = false
      input.press('KeyW')
      for (let i = 0; i < 1150; ++i) {
        if (back && hall && !guide.here && walker.pos.x < 8.3 || !back && !guide.target) break
        need(g.state.fling.foot, 'lost footing')
        let aim = guide.trail?.aim
        if (guide.here === tailor) {
          need(!guide.trail && guide.streetExit === back, 'wrong floor plan or exit')
          if (guide.inside.area === 'Hall') hall = true
          if (guide.inside.suite?.through) rooms.add(guide.inside.suite.number)
          const a = back ? tailor.front : tailor.rear, b = back ? tailor.rear : tailor.front
          aim = a.clone().lerp(b, -.11)
        }
        for (const d of tailor.building.shell.doors) if (town.doors.swing(d.thing)) doors.add(d.thing)
        const p = walker.pos
        need(aim, 'lost directions')
        const turn = trig(Math.atan2(aim.x - p.x, p.z - aim.z) - g.rig.yaw)
        input.look(Math.max(-.16, Math.min(.16, turn)) / .0022, 0)
        tick()
        // Small corrections while following directions used to leave the
        // camera staring at the spyhole through the entire latch stroke.
        const touch = g.state.fling.foot.doorway.touch, hand = g.ragdoll.reach
        if (touch?.phase === 'press' && hand?.weight === 1 && g.rig.reveal === 0) {
          const palm = g.doll.hands[hand.side]
          palm.getWorldPosition(point).project(camera)
          need(palm.visible && point.z < 1 && Math.max(Math.abs(point.x), Math.abs(point.y)) < .72, 'lost the lever on ' + touch.door.name)
          grips.add(touch.door)
        }
        if (touch?.phase === 'through' && grips.has(touch.door)) {
          need(last.distanceTo(camera.position) < .135, 'camera jumped going through ' + touch.door.name)
        }
        last.copy(camera.position)
      }
      input.release('KeyW')
      tick(8)
      need(hall && rooms.size === 2 && doors.size === 3, 'hall, rooms, doors ' + [back, hall, rooms.size, walker.pos.toArray(), ...[...doors].map(t => t.name)])
      need([...doors].every(d => d.state === 'home'), 'door broken')
      need(grips.size >= 2, 'missing indoor grip on the shortcut')
    }
    walk(false)
    need(!guide.target && guide.metres(garden) < 4, 'missed the greenhouse')
    guide.pin(guide.addresses.find(a => a.name === 'Clod Mutual HQ'))
    walk(true)
    need(guide.at.x < 10 && guide.target, 'wrong side of the shop')

    // A route can be recalculated just east or west of a waypoint.
    // Cut across each join as a walker. A straight capsule sweep from
    // the original start alone misses the drop between the two aprons.
    for (const e of [-1, 1]) for (const k of [-1, 1]) {
      const z = k > 0 ? bank : farBank
      g.stroll(new THREE.Vector3(e * (edge - 1.27), .14, z + 3.51 * k), Math.atan2(e * .44, k), false, () => {})
      tick(26)
      input.press('KeyW')
      let peak = 0
      for (let i = 0; i < 163; i++) {
        tick()
        const p = walker.pos
        peak = Math.max(peak, p.y)
        need(Math.abs(p.y - .88 - elevation(p)) < .149, 'walked off quay ' + p.toArray())
      }
      input.release('KeyW')
      need(peak > 1.66 && (z - walker.pos.z) * k > 3.95, 'caught on the ramp ' + walker.pos.toArray())
    }

    start()
    // Remove passing traffic so a pedestrian or a reversing van cannot
    // change the steering test. Keep the real parked cars and kerbs.
    const traffic = town.life.traffic
    traffic.most = 0
    for (const driver of traffic.drivers) driver.car.leave()
    guide.pin(garden)
    tap('KeyC')
    bot.transfer(true)
    tick(30)
    need(guide.gear && guide.trail.park, 'already parked beside the entrance')
    survey()
    // The public road turns at the junction. A trip to the fair or a
    // timed visit must not use the workshop as a shortcut, either way.
    const startAt = guide.at.clone()
    for (const [x, z, pin] of [[-20, 66, stop('wheel')], [-41, 95, tailor]]) {
      guide.at.set(x, .68, z)
      guide.pin(pin)
      const legs = guide.trail.legs, bay = guide.garage.front
      need(legs.some(l => l.by === 'drive'), 'missing drive to ' + pin.name)
      let from = guide.at
      for (const to of legs) {
        const t = (bay.z - from.z) / (to.z - from.z)
        if (to.by === 'drive' && t >= 0 && t <= 1) {
          need(Math.abs(from.x + t * (to.x - from.x) - bay.x) > 1.5, 'routed through the lift to ' + pin.name)
        }
        from = to
      }
    }
    guide.at.copy(guide.garage.front)
    guide.pin(stop('wheel'))
    need(guide.trail?.legs[0].by === 'drive', 'no way to drive out of the repair bay')
    guide.at.copy(startAt)
    guide.pin(stop('wash'))
    const approach = guide.trail.metres
    need(guide.trail.legs.every(p => p.by === 'drive'), 'parked before the wash')
    for (let i = 0; i < 1740 && guide.target; i++) {
      const { aim } = guide.trail, p = walker.pos
      need(guide.gear, 'walked the car route')
      const turn = trig(Math.atan2(aim.x - p.x, aim.z - p.z) - walker.yaw)
      input.stick.x = -Math.max(-1, Math.min(1, turn * 3.62))
      input.stick.y = walker.vel.length() < 6.65 ? 1 : 0
      tick()
    }
    input.stick.x = input.stick.y = 0
    need(!guide.target && guide.metres(stop('wash')) <= 4, 'missed the entrance')
    return { scanned, segments, walk: meters, drive: approach }
  }, { height: DECK, edge: EAST + QUAY.width, bank: SOUTH + QUAY.width, farBank: NORTH - QUAY.width, ramp: QUAY.ramp })
  assert.deepEqual(errors, [])
  console.log('PASS directions', result)
} finally { await browser.close() }
