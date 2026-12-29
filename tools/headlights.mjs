// Actual switch state, running lights and reflections. Drive in and
// out of every visibility condition and leave the next journey on auto.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 924, height: 520 })
try {
  const report = await page.evaluate(() => {
    const { game: g, step, input, THREE: T } = clod
    const { town, climate } = g, glints = climate.glints
    const wait = (n = 1) => step(n, 1 / 60, false)
    function tap(code) { input.press(code); input.release(code); wait(3) }
    const need = (ok, why) => { if (!ok) throw Error(why) }
    const heard = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (event, cue) => { heard.push(event); play(event, cue) }
    const runs = []
    for (const [time, weather, dim] of [
      ['day', 'clear', false], ['night', 'clear', true], ['morning', 'snow', true],
      ['day', 'fog', true], ['sunset', 'clear', true], ['day', 'rain', true], ['night', 'storm', true],
    ]) {
      bot.clean()
      g.setting({ time, weather, mode: 'roam' })
      g.play('roam')
      // Keep rain and wind, but a random lightning blast can fling the
      // car mid-transfer. The weather-storm case exercises those blasts.
      if (weather === 'storm') climate.left = 0
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(15)
      const drive = g.state.fling.foot.drive, car = drive.nearby, twin = town.parked.find(t => t !== car)
      const a = car.spec.axles
      const check = (on, why) => {
        need(a.lamps.every(l => l.lit.visible === on && l.lens.visible === !on) &&
          a.headlights === on && a.tail.visible === on && !twin.spec.axles.headlights, why + ' ' + time + ' ' + weather)
        if (drive.car) need(document.querySelector('.dials span').hidden !== on, 'dashboard missed the change')
      }
      tap('KeyH')
      check(false, 'a pedestrian operated the switch')
      tap('KeyC')
      bot.transfer(true)
      wait(3)
      check(dim, 'wrong automatic setting')
      heard.length = 0
      input.press('KeyH')
      wait(16)
      input.release('KeyH')
      check(!dim, 'switch reverted on a held key')
      need(heard.includes('tick'), 'switch failed to click')
      if (weather === 'storm') {
        const behind = new T.Vector3(0, 1.5, -6).applyQuaternion(car.spec.object.quaternion).add(car.body.translation())
        const count = () => { glints.draw(behind, [], [car], true, true); return glints.n }
        need(!count(), 'wet road reflected switched-off lights')
        input.press('Space')
        wait(4)
        need(a.braking && count() === 2, 'no stop lights with lights out')
        input.release('Space')
        input.press('KeyS')
        wait(12)
        need(a.backing && count() === 2, 'no reverse lights with lights out')
        input.release('KeyS')
        wait()
      }
      tap('KeyH')
      check(dim, 'switch did not toggle back')
      tap('KeyH')
      tap('KeyC')
      bot.transfer(false)
      wait(12)
      check(false, 'empty car kept the lights on')
      if (weather === 'clear') {
        tap('KeyC')
        bot.transfer(true)
        wait(3)
        need(drive.car === car, 'failed to get back in')
        check(dim, 'next journey inherited the switch')
      }
      runs.push(time + ' ' + weather)
    }
    return runs
  })
  assert.deepEqual(errors, [])
  console.log('PASS headlight switch', report.join(', '))
} finally { await browser.close() }
