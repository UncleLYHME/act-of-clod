// Drive the courtesy car and the plumber's van through both arches
// and back onto the boulevard. Only the van needs a lift to the start.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { WASH, LOOP } from '../src/world/layout.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 972, height: 548 })
try {
  const results = await page.evaluate(({ x, z, start, exit, bend, gate, boulevard }) => {
    bot.clean()
    const { game: g, THREE: T, camera, input, step } = clod
    const { wash, site } = g.town, { cycle, pump, finish } = wash
    const p = g.walker.pos, tap = key => { input.press(key); input.release(key) }
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const reward = site.events.reward, sfx = g.sound.play.bind(g.sound)
    const paid = [], heard = []
    site.events.reward = (name, amount) => {
      if (['Clean getaway', 'Spin cycle'].includes(name)) paid.push(amount)
      reward(name, amount)
    }
    g.sound.play = (id, cue) => {
      if (cue?.at?.x > 100 && ['tick', 'wash', 'splash', 'ding', 'squeak', 'scrub', 'step'].includes(id)) heard.push(id)
      sfx(id, cue)
    }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, p, vel: g.walker.vel, eye: camera.position, cycle, paid, heard: heard.slice(-9) }))
    }
    function place(u, v, yaw) {
      g.stroll(new T.Vector3(u, .15, v), yaw, false, () => {})
      wait(41)
    }
    function reset() {
      hz = 60
      g.setting({ time: 'day', weather: 'clear' })
      g.play('roam')
      wait(13)
      const { traffic } = g.town.life
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      heard.length = paid.length = 0
      need(!cycle.extra && !cycle.power && !cycle.spray && !cycle.air && !pump.key.position.z, 'dirty reset')
      need(finish.finishes.size === 1 && finish.finishes.get(finish.first)?.x === 1, 'stale road dirt on reset')
    }
    function drive(van, rate) {
      reset()
      if (van) place(2.37, -29.43, Math.PI / 2)
      else place(x + 1.68, start + .43, -Math.PI / 2)
      tap('KeyC')
      wait()
      bot.transfer(true)
      wait(42)
      const driver = g.state.fling.foot.drive, car = driver.car
      need(car && (van ? car.spec.axles.truck : car === finish.first), 'missed the door')
      const axles = car.spec.axles, coat = () => finish.finishes.get(car)
      const paint = axles.chassis.material
      if (van) {
        need(!coat(), 'clean paint no longer pooled')
        // Aim across the rails, a full vehicle length clear of the
        // parked courtesy car so contact cannot change the approach.
        car.body.setTranslation(new T.Vector3(x + 1.25, .885, start - 4.66), true)
        car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI - .097), true)
        wait(115)
      } else need(finish.finishes.size === 1 && coat().x > .95, 'no dirt at start')
      hz = rate
      const { dashboard: { blades }, windows } = site.cabins.rigs.get(car)
      const rinse = () => site.cabins.mesh.geometry.getAttribute('aSweep').getW(windows[0].slot)
      const lights = g.town.life.lights
      lights.calm = van
      let sweep = 0, lamp = false, linedUp = 0, correction = 0
      const eye = camera.position.clone()
      let distance = 0, peak = 0, foam = 0, rake = 0, height = 4, wipers = 0
      input.press('KeyW')
      for (let i = 0; i < hz * 17 && p.z > z - gate - 5.1; i++) {
        // The last few pixels of an upward thumb drag are seldom dead straight.
        input.stick.x = van && Math.abs(p.z - z) < gate + 9 ? -.053 : 0
        wait()
        distance = Math.max(distance, camera.position.distanceTo(eye) * hz)
        eye.copy(camera.position)
        peak = Math.max(peak, cycle.power)
        height = Math.min(height, cycle.height)
        foam = Math.max(foam, coat()?.z ?? 0)
        if (Math.abs(p.z - z) < 3) rake = Math.max(rake, g.walker.vel.length())
        if (axles.wet) wipers++
        need(Math.abs(rinse() - Math.min(1, axles.wet)) < .0001, 'wash water detached from glass')
        sweep = Math.max(sweep, blades[0].arm.rotation.z)
        lamp ||= wash.bay.signals[1].visible
        if (Math.abs(p.z - z) <= gate) linedUp = Math.max(linedUp, Math.abs(p.x - x))
        correction = Math.max(correction, Math.abs(axles.steer))
        need(driver.car && !car.spec.burning() && Math.abs(p.x - x) < (van ? 2 : .35), 'hit the wash')
      }
      input.release('KeyW')
      input.stick.x = 0
      need(peak === 1 && rake < 4 && foam > .8 && distance < 32 && wipers > hz, 'bad cycle ' + [peak, rake, foam, distance, wipers])
      need(coat().x < .01 && coat().z < .01 && coat().y > .75, 'wash failed ' + coat().toArray())
      const wet = axles.chassis.material
      if (van) {
        clod.post.render(0)
        need(wet !== paint && axles.chassis.layers.isEnabled(0) && !axles.chassis.layers.isEnabled(2), 'missing wet paint')
      }
      need(height < (van ? 2.88 : 2.46) && height > (van ? 2.6 : 2.17), 'roller clearance ' + height)
      lights.calm = false
      need(van ? sweep < .09 : sweep > 1.55, 'bad wipers ' + sweep)
      need(linedUp < .35 && (!van || correction > .21), 'wheels did not align ' + [linedUp, correction])
      need(lamp && heard.includes('scrub'), 'no amber light or brushes')
      need(heard.includes('wash') && heard.includes('ding') && paid.join() === '1750', 'no payment')
      if (!van) {
        input.press('Space')
        wait(Math.round(.5 * hz))
        input.release('Space')
        input.press('KeyS')
        for (let i = 0; i < hz * 12 && p.z < z + gate + 1.66; i++) wait()
        input.release('KeyS')
        need(p.z > z + gate && heard.filter(f => f === 'ding').length === 2 && paid.length === 1, 'no reverse, or duplicate')
        input.press('KeyW')
        for (let i = 0; i < hz * 15 && p.z > z - gate - 5.1; i++) wait()
        input.release('KeyW')
        need(p.z < z - gate - 4 && paid.length === 1, 'no return from reverse')
      }
      // Aim down the lane, then five metres ahead around its bend.
      const cx = x - bend, cz = exit + bend
      let worst = 0
      for (let i = 0; i < hz * 12 && p.x > boulevard + 3.3; i++) {
        const current = Math.atan2(cz - p.z, p.x - cx)
        const aim = Math.min(Math.PI / 2, Math.max(0, current + 5.2 / bend))
        const across = current >= Math.PI / 2 ? p.x - 5 : cx + bend * Math.cos(aim)
        const turn = Math.atan2(across - p.x, cz - bend * Math.sin(aim) - p.z) - g.walker.yaw
        input.stick.x = -Math.max(-1, Math.min(1, 3.62 * Math.atan2(Math.sin(turn), Math.cos(turn))))
        input.stick.y = g.walker.vel.length() < 6.7 ? 1 : 0
        if (current > 0 && current < Math.PI / 2) worst = Math.max(worst, Math.abs(Math.hypot(p.x - cx, p.z - cz) - bend))
        wait()
      }
      input.stick.x = input.stick.y = 0
      input.press('Space')
      wait(hz)
      input.release('Space')
      need(worst < 1.9 && p.x < boulevard + 4.1 && Math.abs(p.z - exit) < 1.51 && driver.car, 'missed bend ' + worst)
      need(!axles.wet && !rinse() && !cycle.power && !car.spec.burning(), 'still washing')
      need(wash.bay.signals[0].visible && blades[0].arm.rotation.z < .09, 'light or wipers stuck')
      const report = { van, hz, height, foam, distance, sweep, linedUp, worst, end: p.toArray() }
      if (van) {
        for (let i = 0; i < hz * 15; i++) finish.step(1 / hz, null, null, 0)
        clod.post.render(0)
        need(!coat() && axles.chassis.material === paint && axles.chassis.layers.isEnabled(2), 'dry van stayed separate')
        // Even a cleared field of wheat throws up mud. Reuse the van's own finish.
        car.body.setTranslation(new T.Vector3(-66.57, .85, -121.93), true)
        car.body.setRotation(new T.Quaternion(), true)
        car.body.setAngvel(new T.Vector3(), true)
        car.body.setLinvel(new T.Vector3(0, 0, 6), true)
        input.press('KeyW')
        wait(Math.round(hz / 3))
        input.release('KeyW')
        clod.post.render(0)
        need(p.z > -120.5 && coat()?.x > .003 && !coat().y && axles.chassis.material === wet && !axles.chassis.layers.isEnabled(2), 'no dirt from wheat')
      }
      g.toMenu()
      return report
    }
    function park() {
      reset()
      place(x + 1.68, start + .43, -Math.PI / 2)
      tap('KeyC')
      wait()
      bot.transfer(true)
      const driver = g.state.fling.foot.drive, car = driver.car
      wait(40)
      input.press('KeyW')
      for (let i = 0; i < 60 * 10 && p.z > z + 3.24; i++) wait()
      input.release('KeyW')
      input.press('Space')
      wait(41)
      input.release('Space')
      need(Math.abs(p.z - z - 3) < .4 && !paid.length, 'could not park')
      tap('KeyC')
      wait()
      bot.transfer(false)
      wait(28)
      need(wash.parked === car && wash.bay.signals[2].visible && !driver.car, 'no stop light')
      place(x + 6.5, z + 3, 0)
      wait(250)
      need(!paid.length && !cycle.power && wash.inside.id === car.id, 'parked car kept the pumps on or vanished')
      g.toMenu()
      return 'park under the brushes, step out and wait for shutoff'
    }
    function walk() {
      reset()
      place(pump.at.x, pump.at.z + .65, 0)
      need(wash.hint(p, false)?.includes('Smack'), 'no hint')
      tap('KeyQ')
      wait(7)
      need(!cycle.extra && !pump.key.position.z, 'triggered before contact')
      wait(8)
      need(cycle.extra > 10 && pump.key.position.z < -.06, 'button stuck')
      wait(39)
      need(cycle.air === 1 && pump.needle.rotation.z < -1.4 && !pump.key.position.z, 'no pressure')
      const left = cycle.extra
      tap('KeyQ')
      wait(30)
      need(cycle.extra < left && heard.includes('squeak') && heard.includes('splash'), 'button bounced twice')
      place(x, z + gate + 2.31, 0)
      hz = 120
      input.press('KeyW')
      for (let i = 0; i < hz * 8 && p.z > z - gate - 2; i++) wait()
      input.release('KeyW')
      need(p.z < z - gate && cycle.extra > 0 && paid.join() === '1750', 'missed on foot')
      need(heard.includes('step') && heard.includes('scrub'), 'no footfalls or brushes')
      g.toMenu()
      reset()
      return 'extra foam, repeat, walk-through and reset'
    }
    return [drive(false, 60), drive(true, 30), park(), walk()]
  }, { ...WASH, boulevard: LOOP.x })
  assert.deepEqual(errors, [])
  console.log('PASS', results)
} finally { await browser.close() }
