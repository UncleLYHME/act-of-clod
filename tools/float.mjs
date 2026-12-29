// The float starts facing the parkway. Let it cross both lanes and
// drive directly into the tree beside the promenade, with no traffic.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 848, height: 480 })
try {
  const report = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const need = (ok, why) => { if (!ok) throw Error(why) }
    const tests = []
    const town = g.town, truck = town.parked.find(t => t.name === 'Milk float')
    const bottles = g.physics.things.filter(t => t.name === 'Loose pint')
    const active = () => bottles.filter(t => t.state !== 'gone')
    const struck = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (k, o) => {
      if (k === 'glass' || k === 'clink') struck.push(k)
      return play(k, o)
    }
    const { p, q } = truck.home
    const cab = town.site.cabins.rigs.get(truck)
    need(bottles.length === 6 && cab.windows.length === 4, 'short load or missing pane')
    const { chassis } = truck.spec.axles
    const rack = chassis.children.find(o => o.name === 'Unstrapped pints')
    need(truck.spec.axles.roof >= 1.63, 'brushes hit the roof badge')
    for (const rate of [30, 60, 120]) {
      bot.clean()
      g.setting({ mode: 'roam', weather: 'clear', time: 'day' })
      g.play('roam')
      const traffic = town.life.traffic
      traffic.most = 0
      for (const c of traffic.drivers) c.car.leave()
      const advance = (n = 1) => step(n, 1 / rate, false)
      const tap = code => { input.press(code); input.release(code); advance() }
      advance(8)
      if (rate === 60) {
        // Check the first visible surface. The old hazard mesh flashed
        // inside the yellow headlamp housing and could never be seen.
        const axle = truck.spec.axles
        need(axle.warn(), 'parked alarm would not start')
        advance()
        chassis.updateWorldMatrix(true, true)
        need(axle.hazards.visible, 'alarm did not flash')
        for (const e of [-1, 1]) {
          const from = chassis.localToWorld(new T.Vector3(.795 * e, .167, 2.5))
          const d = new T.Vector3(0, 0, -1).transformDirection(chassis.matrixWorld)
          const ray = new T.Raycaster(from, d, 0, 1)
          ray.layers.enableAll() // pooled lamps and the cab use separate layers
          const hits = ray.intersectObjects([chassis, axle.hazards], false)
          need(hits.length && hits[0].object === axle.hazards, 'front hazard obscured on side ' + e)
        }
        advance(18)
        need(!axle.hazards.visible, 'hazard stayed lit')
      }
      const side = rate === 60 ? 1 : -1
      const at = new T.Vector3(side * 1.68, 0, .72).applyQuaternion(q).add(p)
      const dir = new T.Vector3(-side, 0, 0).applyQuaternion(q)
      g.stroll(at, Math.atan2(dir.x, -dir.z), false, () => {})
      advance(rate / 5)
      need(!active().length && rack.visible, 'unsecured load survived reset')
      tap('KeyC')
      bot.transfer(true)
      advance(rate / 2)
      if (!g.rig.driverView.active) tap('KeyV')
      advance(rate)
      need(g.rig.driverView.active && g.state.fling.foot.drive.car === truck, 'boarded the wrong cab')
      struck.length = 0
      let spill = 0, loose = 0, clean = 0
      input.press('KeyW')
      for (let n = 0; n < rate * 5; n++) {
        advance()
        const x = truck.body.translation().x
        if (x > -86) {
          need(!active().length && rack.visible, 'spilled pints leaving the bay')
          clean = p.x - x
        }
        if (!spill && !rack.visible) {
          spill = p.x - x
          need(active().length === 6, 'load vanished on impact')
          input.release('KeyW')
        }
        if (active().length >= 4) loose++
      }
      input.release('KeyW')
      need(clean > 18 && spill > 24, 'never reached the promenade')
      need(loose / rate > .21, 'pints burst in the tray')
      need(!rack.visible && active().length < 4, 'no bottles broke on the ground')
      need(struck.filter(k => k === 'clink').length === 1 && struck.includes('glass'), 'missing or repeated crash sound')
      tests.push({ rate, spill, loose, broken: 6 - active().length })
    }
    return tests
  })
  assert.deepEqual(errors, [])
  console.log('Milk delivery', report)
} finally {
  await browser.close()
}
