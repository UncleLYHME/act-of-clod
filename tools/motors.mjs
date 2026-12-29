// Board at the kerb, then test each model on the same empty straight.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 848, height: 480 })
try {
  const report = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const { town } = g, cars = new Map(town.parked.map(t => [t.name, t]))
    const runs = [], advance = (n = 1) => step(n, 1 / 60, false)
    const names = town.life.traffic.drivers.map(d => d.car.thing.name)
    if (!names.includes('Company car') || !names.includes('Learner driver') ||
        names.filter(n => n.startsWith('Taxi')).length !== 2) throw Error('lost traffic names')
    const update = g.sound.update.bind(g.sound)
    let voice
    g.sound.update = o => { voice = o.engine; update(o) }
    for (const [name, car] of cars) {
      const { motor, axles } = car.spec, { p, q } = car.home
      const need = (ok, why) => { if (!ok) throw Error(name + ': ' + why) }
      need(motor, 'missing motor')
      bot.clean()
      g.setting({ mode: 'roam', weather: 'clear', time: 'day' })
      g.play('roam')
      town.life.traffic.most = 0
      for (const c of town.life.traffic.drivers) c.car.leave()
      advance(10)
      const at = new T.Vector3(-1.68, 0, axles.truck ? .72 : -.432).applyQuaternion(q).add(p)
      const d = new T.Vector3(1, 0, 0).applyQuaternion(q)
      g.stroll(at, Math.atan2(d.x, -d.z), false, () => {})
      advance(15)
      const drive = g.state.fling.foot.drive, body = car.body
      need(drive.nearby === car, 'no prompt at the handle')
      input.press('KeyC')
      input.release('KeyC')
      advance()
      bot.transfer(true)
      need(drive.car === car, 'wrong car')
      body.setTranslation({ x: 78.88, y: axles.truck ? .85 : .71, z: -130 }, true)
      body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
      body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      advance(24)
      let top = 0, seconds = 0, drops = 0, previous = 0
      input.press('KeyW')
      for (let n = 1; n <= 240; n++) {
        advance()
        const speed = body.linvel().z
        top = Math.max(top, speed)
        if (!seconds && speed >= 10) seconds = n / 60
        if (drive.revs < previous - .02) drops++
        previous = drive.revs
        if (speed > motor.top - .06) break
      }
      input.release('KeyW')
      need(drive.car === car && seconds && Math.abs(motor.top - top) < .1, 'measured ' + top + ', rated ' + motor.top)
      need(motor.electric ? !drops : drops >= 2, 'unexpected revs under power')
      need(Math.abs(axles.kph - 3.6 * top) < .1, 'dashboard drift')
      // Use a common approach speed to compare brakes.
      body.setLinvel({ x: 0, y: 0, z: 12 }, true)
      const start = body.translation().z
      input.press('Space')
      advance(60)
      input.release('Space')
      const stop = body.translation().z - start
      need(axles.braking && Math.abs(body.linvel().z) < .1 && stop > 1, 'failed to stop')
      input.press('KeyS')
      advance(94)
      input.release('KeyS')
      need(Math.abs(body.linvel().z + motor.reverse) < .12 && axles.backing, 'reverse gear')
      runs.push({ name, kph: Math.round(3.6 * top), seconds, stop })
      if (motor.electric) {
        need(voice > 0, 'silent while reversing')
        g.state.fling.claim.feat('Test drive', 500)
        g.retry()
        advance(4)
        need(g.state.kind === 'claim' && g.state.driver && voice === undefined, 'engine still running on receipt')
      }
    }
    return runs
  })
  assert.deepEqual(errors, [])
  console.table(report)
  assert.ok(new Set(report.map(r => r.kph)).size >= 11)
  const run = name => report.find(r => r.name === name)
  for (const metric of ['seconds', 'stop']) {
    assert.ok(run('Hot hatch')[metric] < run('Family hatchback')[metric])
    assert.ok(run('Family hatchback')[metric] < run('Moving day')[metric])
  }
} finally {
  await browser.close()
}
