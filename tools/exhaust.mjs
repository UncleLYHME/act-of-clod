// Watch actual emitted particles through cold starts, moving off, a
// cracked radiator and a shutdown. Include the quiet electric vehicle.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 864, height: 486 })
try {
  const report = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod, { town } = g
    const { exhaust } = g.climate, { plume } = exhaust, runs = []
    const need = (ok, why) => { if (!ok) throw Error(why + ' ' + JSON.stringify(runs)) }
    const active = () => exhaust.wisps.filter(w => w.born >= 0 && town.site.time - w.born < w.life)
    let hz = 60
    const advance = (count = 1) => step(count, 1 / hz, false)
    const tap = code => { input.press(code); input.release(code); advance() }
    function start(name, weather, time = 'day') {
      bot.clean()
      g.setting({ mode: 'roam', weather, time })
      g.play('roam')
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      advance(12)
      const car = town.parked.find(t => t.name === name)
      const { p, q } = car.home, a = car.spec.axles
      const pos = new T.Vector3(-1.68, 0, a.truck ? .72 : -.432).applyQuaternion(q).add(p)
      const dir = new T.Vector3(1, 0, 0).applyQuaternion(q)
      g.stroll(pos, Math.atan2(dir.x, -dir.z), false, () => {})
      advance(hz / 2)
      need(!plume.mesh.visible && !active().length, 'parked car smoking before boarding')
      tap('KeyC')
      bot.transfer(true)
      need(g.state.fling.foot.drive.car === car, 'wrong vehicle')
      advance(hz)
      const n = plume.mesh.geometry.instanceCount
      need(n === active().length, 'shader and simulation disagree')
      runs.push({ name, weather, time, hz, n })
      return car
    }

    const name = 'Family hatchback'
    for (const rate of [30, 60, 120]) {
      hz = rate
      const car = start(name, 'snow'), wisps = active()
      need(wisps.length >= 12 && wisps.length <= 24 && plume.mesh.visible, 'no cold idle or emission follows display rate')
      const rear = new T.Vector3(.524, -.343, -1.87).applyQuaternion(car.spec.object.quaternion).add(car.spec.object.position)
      const idle = wisps.at(-1)
      need(idle.start.distanceTo(rear) < .08 && idle.dark < .1, 'mist not coming from pipe')
      const old = idle.start.clone()
      input.press('KeyW')
      advance(hz / 2)
      input.release('KeyW')
      need(idle.start.equals(old) && car.spec.object.position.distanceTo(old) > 2.25, 'cloud glued to the moving car')
      tap('KeyC')
      tap('KeyC')
      for (let i = 0; i < hz * 4 && g.state.fling.foot.drive.car; i++) advance()
      advance(2 * hz)
      need(!plume.mesh.visible && !active().length, 'exhaust continued after leaving')
    }
    hz = 60
    start('Milk float', 'snow')
    need(!active().length, 'electric exhaust')
    start("Plumber's van", 'fog', 'morning')
    need(active().length > 9, 'no condensation on a cold morning')
    const x = 78.88
    town.site.add({ name: 'Test barrier', nature: 'fixed', cover: 'street', at: [x, 1, -98],
      value: 0, shapes: [{ kind: 'box', half: [2, 1, .43] }] })
    for (const motor of [name, "Plumber's van"]) {
      const wreck = start(motor, 'snow'), { body } = wreck, { axles, object } = wreck.spec
      // Follow the actual centre of the dark cap on the tailpipe
      // through the dent, independently of the particle emitter.
      const tip = new T.Vector3(.524, axles.truck ? -.48 : -.343, axles.truck ? -2.05 : -1.87)
      const original = axles.chassis.geometry.getAttribute('position'), cap = new T.Vector3()
      let index = 0
      while (index < original.count && cap.fromBufferAttribute(original, index).distanceTo(tip) > .0001) index++
      need(index < original.count, 'missing tailpipe')
      body.setTranslation({ x, y: axles.truck ? .84 : .69, z: -103 }, true)
      body.setRotation(new T.Quaternion(0, 1, 0, 0), true)
      body.setLinvel({ x: 0, y: 0, z: 21 }, true)
      body.setAngvel(new T.Vector3(), true)
      advance(100)
      input.press('Space')
      advance(51)
      input.release('Space')
      cap.fromBufferAttribute(axles.chassis.geometry.getAttribute('position'), index)
      need(cap.distanceTo(tip) > .105 && !axles.wear.engine, 'impact missed the tailpipe')
      const world = cap.applyQuaternion(axles.chassis.quaternion).applyQuaternion(object.quaternion).add(object.position)
      const latest = active().sort((a, b) => b.born - a.born)[0]
      need(latest && latest.start.distanceTo(world) < .022, 'exhaust came from the old pipe position')
    }
    const car = start(name, 'clear')
    need(!active().length, 'visible exhaust on a warm day')
    const b = car.body, { axles: a } = car.spec
    b.setTranslation({ x, y: .68, z: -103 }, true)
    b.setRotation(new T.Quaternion(), true)
    b.setLinvel({ x: 0, y: 0, z: 22 }, true)
    b.setAngvel(new T.Vector3(), true)
    advance(75)
    const fume = active(), young = fume.reduce((p, w) => p.born > w.born ? p : w)
    const local = young.start.clone().sub(b.translation()).applyQuaternion(car.spec.object.quaternion.clone().invert())
    need(fume.length > 10 && young.dark > .5 && local.z > 1 && local.y > .15 && a.wear.engine > .7, 'smoke missed the bonnet')
    need(plume.mesh.visible && plume.soot.array.some(v => v > .5), 'smoke missing in rendered buffer')
    tap('KeyC')
    bot.transfer(false)
    advance(hz * 3)
    need(active().length > 0 && !a.occupied, 'hot engine cooled instantly')
    advance(hz * 18)
    need(!plume.mesh.visible && active().length === 0, 'abandoned engine never cooled')
    // Five flings returns to aim without mending the town. Watch a
    // parked car through two of those resets.
    g.play('annual')
    need(!a.wear.engine && !active().length, 'new round kept a wreck')
    const play = g.sound.play.bind(g.sound)
    let leaks = 0
    g.sound.play = (event, cue) => { if (event === 'drains') leaks++; play(event, cue) }
    const tick = () => {
      town.site.eye.copy(b.translation())
      advance()
    }
    a.wear.engine = .71
    tick()
    need(leaks === 1 && active().length > 0, 'radiator did not rupture')
    g.retry()
    tick()
    need(a.wear.engine === .71 && leaks === 1 && active().length > 0, 'hot wreck hissed twice or stopped smoking')
    advance(hz * 18)
    need(!plume.mesh.visible && active().length === 0, 'parked wreck never cooled')
    g.retry()
    tick()
    need(a.wear.engine === .71 && leaks === 1 && !active().length, 'cold wreck reheated')
    return { runs, hood: local.toArray(), smoke: fume.length }
  })
  assert.deepEqual(errors, [])
  console.table(report.runs)
  console.log('PASS radiator, cold starts, exhaust and cooldown', report.hood, report.smoke)
} finally { await browser.close() }
