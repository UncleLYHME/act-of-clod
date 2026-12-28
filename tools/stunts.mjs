// Start beside the stunt car and drive with the regular controls.
// The tape measure reads the first tyre down, including at low frame rates.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { STUNT } from '../src/world/layout.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 950, height: 548 })
try {
  const result = await page.evaluate(({ x, lip, start, goal, end, lane }) => {
    bot.clean()
    const { game: g, input, camera, step, THREE: T } = clod
    const { stunts: area, site: s } = g.town
    const sound = g.sound.play.bind(g.sound), pay = s.events.reward
    const bonuses = [], heard = []
    s.events.reward = (title, amount) => {
      if (title.startsWith('Stunt double')) bonuses.push(amount)
      pay(title, amount)
    }
    g.sound.play = (effect, cue) => {
      if (cue?.at?.x < -98) heard.push(effect)
      sound(effect, cue)
    }
    let hz = 60, d, car
    const tap = code => { input.press(code); input.release(code) }
    const wait = (n = 1) => step(n, 1 / hz, false)
    const need = (ok, why) => {
      if (!ok) throw Error(why + JSON.stringify({ hz, car: d?.car?.name, p: car?.body.translation(), v: car?.body.linvel(),
        armed: area.armed, flying: area.airborne, last: area.last, best: area.best, bonuses, heard: heard.slice(-16) }))
    }
    const startRun = (weather = 'clear') => {
      if (d) g.toMenu()
      hz = 60
      g.setting({ time: 'day', weather })
      g.play('roam')
      wait(15)
      need(!area.best && !area.last && !area.armed && !area.airborne, 'stale score')
      g.stroll(new T.Vector3(x + .06, .111, start + .43), -Math.PI / 2, false, () => {})
      wait(44)
      tap('KeyC')
      wait()
      bot.transfer(true)
      wait(42)
      d = g.state.fling.foot.drive
      car = d.car
      need(car?.name === 'Stunt double', 'wrong car')
      heard.length = 0
    }
    const lineUp = (z, at = x) => {
      const { body } = car
      body.setTranslation(new T.Vector3(at, .71, z), true)
      body.setRotation(car.home.q, true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      wait(24)
      heard.length = 0
    }
    const drive = (rate, hard = false) => {
      hz = rate
      let peak = 0, air = 0, roll = 0, longest = 0, most = 0, first = null
      const cam = camera.position.clone()
      input.press('KeyW')
      for (let i = 0; i < hz * 7; i++) {
        wait()
        const p = car.body.translation(), v = car.body.linvel()
        peak = Math.max(peak, p.y)
        roll = Math.max(roll, area.view(g.walker.pos))
        if (area.airborne) air += 1 / hz
        if (air && p.y < 1.32 && !first && !area.airborne) first = area.last
        if (p.z <= lip + 7 && p.z > end + 10) longest = Math.max(longest, cam.distanceTo(camera.position) * rate)
        cam.copy(camera.position)
        if (!hard && p.z < lip - 25) break
        if (p.z < end + 5) most = Math.max(most, v.z)
        if (p.z < end || !d.car) break
      }
      input.release('KeyW')
      need(d.car && peak > 3 && air > .32 && roll > .79 && longest < 49, 'launch or camera ' + [peak, air, roll, longest])
      need(first > 5 && heard.includes('swish') && heard.includes('thud'), 'no landing')
      return { peak: +peak.toFixed(2), air: +air.toFixed(2), long: +longest.toFixed(2), metres: first, most }
    }
    startRun()
    const full = drive(60)
    need(full.metres >= goal && bonuses.join() === '3000' && heard.includes('roar'), 'missed bonus')
    need(area.stand.fans.some(f => f.act === 'cheer') && area.stand.fans.some(f => f.act === 'film'), 'missed crowd')
    lineUp(start, x + 1.24)
    const again = drive(30)
    need(again.metres >= goal && bonuses.length === 1, 'repeat bonus')
    lineUp(lip + 19)
    const short = drive(120)
    need(short.metres < goal && !heard.includes('roar') && area.best === Math.max(full.metres, again.metres), 'short jump')
    need(area.stand.fans.some(f => f.act === 'slump') && !area.stand.fans.some(f => f.act === 'cheer'), 'crowd missed shortfall')
    // Bringing the same car back to the starting grid must not accumulate
    // engine damage from clean tyre landings on the tarmac.
    for (let i = 0; i < 28; i++) {
      lineUp(start, x - 1.62)
      const lap = drive(i % 2 ? 60 : 30)
      need(lap.metres > goal && !car.spec.burning() && bonuses.length === 1, 'repeated landing ' + (i + 1))
    }
    startRun()
    // A drive through the landing area alone cannot set a score.
    lineUp(lip - 5)
    input.press('KeyW')
    wait(145)
    input.release('KeyW')
    need(!area.best && !area.last && !area.airborne && bonuses.length === 1, 'scored without ramp')
    startRun()
    // Stay on the throttle after landing and plough into both rows.
    const crash = drive(60, true)
    const barrels = g.physics.things.filter(t => t.name === 'Water barrel')
    const loose = barrels.filter(t => t.home.p.z < end + 1 && t.knocked)
    need(loose.length && heard.includes('splash') && bonuses.join() === '3000,3000' && crash.most < 3, 'crash barrels')
    need(!car.spec.burning(), 'water barrels set the car alight')
    input.press('Space')
    wait(68)
    input.release('Space')
    need(d.car && !car.spec.burning() && Math.abs(car.body.linvel().z) < .75, 'lost the car in the crash cushions')
    startRun('rain')
    need(barrels.every(t => !t.knocked && t.home.p.distanceTo(t.body.translation()) < .028), 'barrel not reset')
    const wet = drive(30)
    need(wet.metres > goal, 'wet launch')
    g.toMenu()
    g.play('roam')
    wait(16)
    g.stroll(new T.Vector3(x + lane + .361, .126, lip - 1.97), 0, false, () => {})
    wait(35)
    heard.length = 0
    tap('KeyQ')
    wait(22)
    need(heard.filter(e => e === 'splash').length === 1 && barrels.filter(t => t.knocked).length === 1, 'no splash on a light slap')
    wait(25)
    heard.length = 0
    tap('KeyQ')
    wait(25)
    need(heard.includes('splash'), 'one slap emptied the barrel')
    return { full, again, short, wet, bonuses, loose: loose.length }
  }, STUNT)
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
