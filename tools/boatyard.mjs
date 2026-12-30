// Board on foot, push the real plunger and cross the quay twice.
// Then run the same lift from shore with people and a car in the way.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { BERTH } from '../src/world/harbour/winch.ts'

const quick = process.argv.includes('--quick'), tall = process.argv.includes('--tall')
const { browser, page, errors } = await open('?manual&q=low&blank', tall ? { width: 390, height: 844 } : { width: 896, height: 504 })
try {
  const results = await page.evaluate(({ rates, berth }) => {
    const { game: g, step, input, camera, THREE: T } = clod
    const { town, walker: w } = g, yard = town.districts.boatyard
    const { winch, boat, shore, gantry } = yard, { land, z, water, blocks } = berth
    const hull = boat.body
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (id, options) => {
      if (options?.at && Math.abs(options.at.z - z) < 5 && options.at.x > 32) sounds.push(id)
      play(id, options)
    }
    let hz = 60
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, p: w.pos, floor: w.underfoot?.name, winch, sounds: sounds.slice(-7) }))
    }
    const tick = (n = 1) => step(n, 1 / hz, false)
    const wait = t => tick(Math.round(hz * t))
    const tap = key => { input.press(key); input.release(key); tick() }
    const walk = (key, t) => { input.press(key); wait(t); input.release(key); wait(.385) }
    const place = (x, atZ, yaw = 0) => {
      g.stroll(new T.Vector3(x, .19, atZ), yaw, false, () => {})
      wait(.82)
      sounds.length = 0
      return g.state.fling
    }
    const fresh = () => {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.wild = false
      town.life.traffic.most = 0
      for (const driver of town.life.traffic.drivers) driver.car.leave()
      wait(.4)
      const p = hull.body.translation()
      need(!winch.moving && !winch.afloat && gantry.ropes.visible && Math.abs(p.x - land) < .001 && Math.abs(p.y - blocks) < .001 &&
        Math.abs(gantry.trolley.position.x - land) < .001 && !hull.before.lengthSq(), 'lift failed to reset')
    }
    const aboard = () => {
      const f = place(land, z + 7)
      need(yard.hint(w.pos)?.includes('ramp'), 'no direction to board')
      walk('KeyW', 2.59)
      need(w.underfoot === hull && w.pos.z < z && yard.hint(w.pos)?.includes('launch'), 'could not board')
      return f
    }
    const dockside = () => {
      const p = shore.thing.home.p
      const f = place(p.x, p.z + .692)
      tap('KeyQ')
      wait(.345)
      need(winch.moving && sounds.includes('tick'), 'shore button failed')
      return f
    }
    const data = []
    for (const rate of rates) {
      hz = rate
      fresh()
      const landing = g.guide.places.find(p => p.symbol === 'launch')
      need(landing && !g.guide.stamped(landing), 'already stamped before boarding')
      g.guide.pin(landing)
      need(g.guide.trail?.legs.length && Math.abs(g.guide.door(landing).x - land) < .01, 'missing route to ramp')
      const f = aboard()
      const control = boat.key.position.clone().add(hull.body.translation()).project(camera)
      need(control.z < 1 && Math.abs(control.x) < .87 && Math.abs(control.y) < .48 && Math.abs(control.x) > .08,
        'control off screen or concealed by rider ' + control.toArray())
      let drift = 0, rise = 0, shortest = Infinity
      const initial = w.pos.clone().sub(hull.body.translation())
      for (const out of [true, false]) {
        const key = boat.key.position.z
        tap('KeyQ')
        wait(.205)
        need(winch.moving && boat.key.position.z < key - .019 && sounds.includes('tick'), 'plunger did not depress')
        for (let i = 0; i < 12 * hz; i++) {
          tick()
          const p = hull.body.translation()
          need(w.underfoot === hull && g.rig.reveal > .96, 'lost the passenger')
          drift = Math.max(drift, w.pos.clone().sub(p).distanceTo(initial))
          rise = Math.max(rise, p.y)
          if (winch.traversing) shortest = Math.min(shortest, g.rig.dist)
          const lines = gantry.ropes.matrix
          const foot = new T.Vector3().applyMatrix4(lines), head = new T.Vector3(0, 1, 0).applyMatrix4(lines)
          need(Math.abs(foot.x - p.x) < .003 && Math.abs(head.x - gantry.trolley.position.x) < .003, 'sling drift')
        }
        need(!winch.moving && winch.afloat === out && Math.abs(w.pos.x - (out ? water : land)) < .045, 'failed to dock')
        need(f.marks.has('launch') && g.guide.stamped(landing) && boat.key.position.z === key, 'no stamp or stuck control')
      }
      need(rise > 4.68 && drift < .046 && shortest > 4.57, 'slipped or lost view ' + [rise, drift, shortest])
      need(['toll', 'creak', 'roller', 'splash', 'hoot', 'latch'].every(id => sounds.includes(id)), 'silent lift')
      walk('KeyS', 2.6)
      need(w.pos.z > z + 6 && w.pos.y < 1 && w.underfoot !== hull, 'could not disembark')
      data.push({ hz, rise, drift, shortest })
    }
    hz = 60
    // Look out over the water from the starboard edge of the helm.
    // As the lift picks up speed the helm is moving with us.
    fresh()
    g.stroll(new T.Vector3(land + .5, blocks + .15, z + .26), 0, false, () => {})
    wait(1)
    walk('KeyW', .5)
    g.rig.yaw = Math.atan2(land - w.pos.x, w.pos.z - z - boat.key.position.z)
    wait(.4)
    tap('KeyQ')
    wait(.4)
    need(winch.moving && w.underfoot === hull, 'missed the lift from starboard')
    g.rig.yaw -= Math.PI / 10
    for (let i = 0; i < 3 * hz; i++) {
      tick()
      need(g.rig.reveal > .96 && camera.position.distanceTo(w.pos) > 2, 'helm hid the rider')
    }
    fresh()
    const empty = dockside()
    wait(11.64)
    need(winch.afloat && !winch.moving && !empty.marks.has('launch') && !g.save.outings?.includes('launch'), 'empty crossing counted')
    dockside()
    wait(4.22)
    const waiting = place(land, z)
    wait(6.9)
    need(winch.stopped && winch.y > 2.44 && sounds.includes('beep') && yard.hint(w.pos)?.includes('stopped'),
      'lowered onto the bystander')
    const above = winch.y
    wait(.51)
    need(Math.abs(winch.y - above) < .005, 'drum continued to creep')
    walk('KeyD', .62)
    wait(3.46)
    need(!winch.moving && !winch.afloat && !waiting.marks.has('launch'), 'did not restart')
    dockside()
    wait(4.27)
    place(water, z)
    wait(6.82)
    need(winch.stopped && winch.y > 2.44, 'lowered onto a wader')
    fresh()
    dockside()
    const car = town.parked.find(c => c.spec.axles && c.state !== 'gone')
    car.body.setTranslation({ x: water, y: .928, z }, true)
    car.body.setLinvel(new T.Vector3(), true)
    wait(12.09)
    need(winch.stopped && winch.y > 2.15, 'lowered onto a car')
    car.body.setTranslation({ x: water, y: .928, z: z - 8 }, true)
    wait(3.19)
    need(!winch.moving && winch.afloat, 'car left but lift failed to restart')
    fresh()
    const dive = aboard()
    tap('KeyQ')
    wait(4.21)
    input.press('KeyS')
    wait(.427)
    tap('Space')
    wait(1.08)
    input.release('KeyS')
    wait(6.35)
    need(winch.afloat && !dive.marks.has('launch') && w.underfoot !== hull, 'jump counted as a crossing')
    fresh()
    const launch = dockside()
    const stop = g.guide.places.find(p => p.symbol === 'launch')
    wait(5.12)
    launch.explode(new T.Vector3().copy(hull.body.translation()).addScalar(.56), .26)
    wait(.42)
    const broken = gantry.trolley.position.x
    need(hull.state === 'loose' && !winch.moving && !gantry.ropes.visible && !gantry.light.visible &&
      yard.hint(w.pos)?.includes('out of service') && !g.guide.available(stop), 'torn slings still carrying the boat')
    tap('KeyQ')
    wait(2.5)
    need(!winch.moving && gantry.trolley.position.x === broken && !launch.marks.has('launch'), 'broken lift restarted')
    fresh()
    need(g.guide.available(stop), 'lift missing from map after repair')
    const hop = aboard()
    tap('KeyQ')
    wait(5.73)
    const before = w.pos.x
    tap('Space')
    wait(.38)
    need(!w.grounded && w.pos.y > berth.high + 1.9 && before - w.pos.x > 1.4, 'jump lost the speed of the lift')
    wait(.84)
    need(w.underfoot === hull && Math.abs(w.pos.x - winch.x) < .24, 'vertical jump fell overboard')
    wait(5.32)
    need(hop.marks.has('launch'), 'lost stamp after jumping in place')
    return data
  }, { berth: BERTH, rates: quick ? [60] : [30, 60, 120] })
  assert.deepEqual(errors, [])
  console.table(results)
} finally { await browser.close() }
