// Follow a real car through a junction, then compare the relay, both
// amber bulbs, the instrument cluster and the reflection in the rain.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 844, height: 390 })
try {
  const report = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const { town, climate } = g, { traffic, streets } = town.life
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = key => { input.press(key); input.release(key); wait(2) }
    const check = (ok, why) => { if (!ok) throw Error(why) }
    const runs = []
    bot.clean()
    g.setting({ time: 'night', weather: 'rain', mode: 'roam' })
    g.play('roam')
    wait(6)
    streets.step = () => {}
    for (const c of streets.people) c.actor.leave()
    town.movers.step = () => {}
    town.movers.tram.remove()
    for (const [name, side] of [['harbourFromWest', 1], ['harbourFromEast', -1]]) {
      traffic.cast({ pick: () => name, range: (a, b) => a === 8 ? 20 : b, chance: () => false }, .1, false)
      const road = traffic.drivers.find(d => d.car.driving).car.road
      for (const d of traffic.drivers) { d.car.leave(); d.due = 1e5 }
      const d = traffic.drivers.at(-1), car = d.car, { signals } = car.thing.spec.axles
      car.enter(road, 36, 0)
      d.pace = 0
      let flashes = 0
      for (let i = 0; i < 95; i++) {
        const lit = signals.lit
        wait()
        check(!signals.bulb(-side).visible && car.v === 0, 'waiting ' + name)
        if (!lit && signals.bulb(side).visible) flashes++
      }
      check(flashes === 3, 'no steady indication in the queue ' + name + ' ' + flashes)
      d.pace = 8
      let turning = false
      for (let i = 0; i < 370 && car.s < 58; i++) {
        wait()
        if (Math.abs(Math.cos(car.spot.yaw)) > .4 && signals.lit === side) turning = true
        check(!signals.bulb(-side).visible, 'opposite side ' + name)
      }
      check(turning && car.s >= 58 && !signals.lit, 'did not clear ' + name + ' ' + car.s)
      runs.push({ name, flashes, distance: car.s - 36 })
      car.leave()
    }

    traffic.most = 0
    wait(8)
    const drive = g.state.fling.foot.drive
    tap('KeyC')
    bot.transfer(true)
    if (!g.rig.driverView.active) tap('KeyV')
    wait(12)
    const car = drive.car, a = car.spec.axles, { signals } = a
    const dash = town.site.cabins.rigs.get(car).dashboard.instruments
    if (a.headlights) tap('KeyH')
    check(!a.headlights && g.rig.driverView.active, 'seat and light switch')
    const play = g.sound.play.bind(g.sound), ticks = []
    g.sound.play = (sound, options) => {
      if (sound === 'tick' && (options?.k === .32 || options?.k === .42)) ticks.push(options.k)
      play(sound, options)
    }
    for (const [key, side] of [['KeyA', 1], ['KeyD', -1]]) {
      input.press(key)
      wait(7)
      input.release(key)
      wait(16)
      check(!signals.lit && !ticks.length, 'indicated on a tap')
      input.press(key)
      let edges = 0
      for (let i = 0; i < 94; i++) {
        const before = signals.lit
        wait()
        check(!signals.bulb(-side).visible && Math.sign(a.steer) === side, 'wrong steering lamp')
        if (before === signals.lit) continue
        edges++
        check(dash.group.parent.visible && dash.arrows.every((arrow, i) =>
          arrow.visible === signals.bulbs[i].visible), 'dash arrow out of sync')
        const { glints } = climate, { position, quaternion } = car.spec.object
        for (const end of [-1, 1]) {
          const eye = new T.Vector3(0, 1.4, end * 6).applyQuaternion(quaternion).add(position)
          glints.draw(eye, [], [car], true, true)
          check(glints.n === Number(!!signals.lit), 'reflection did not blink')
          if (glints.n) {
            const hit = new T.Vector3().fromBufferAttribute(glints.source, 0)
            hit.sub(position).applyQuaternion(quaternion.clone().invert())
            check(Math.sign(hit.x) === side, 'misplaced reflection')
          }
        }
      }
      check(edges === 5 && ticks.length === edges, 'relay missed a flash ' + [edges, ticks])
      input.release(key)
      wait(25)
      check(!signals.lit && ticks.length === edges + 1, 'stuck on after centring')
      runs.push({ key, side, edges, clicks: ticks.length })
      ticks.length = 0
    }
    return runs
  })
  assert.deepEqual(errors, [])
  console.table(report)
} finally { await browser.close() }
