// Board a laden hatchback, hit a low beam or a wall and follow both
// parcels from the roof to the road. Repeat with a passing car.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 844, height: 480 })
try {
  const rows = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const { town, physics } = g, { traffic } = town.life
    const x = 78.88, z = -103
    const wall = town.site.add({ name: 'Test wall', nature: 'fixed', cover: 'street', value: 0,
      at: [x, .67, -98], shapes: [{ kind: 'box', half: [2, .67, .43] }] })
    const [car, other] = town.parked.filter(c => c.name === 'Moving day')
    const { body } = car, { motor, axles: a } = car.spec
    const moving = traffic.drivers.find(d => d.car.thing.spec.axles.rack).car
    const parts = physics.things.filter(t => t.name === 'Moving box' || t.name === 'Suitcase')
    const free = () => parts.filter(t => t.state !== 'gone')
    const loaded = t => t.spec.axles.rack.load.visible && t.spec.motor === motor &&
      t.spec.axles.roof > 1.7 && t.colliders.every(c => c.isEnabled())
    const empty = t => !t.spec.axles.rack.load.visible && t.spec.motor.top > motor.top &&
      t.spec.axles.roof < 1.2 && t.colliders.filter(c => !c.isEnabled()).length === 2
    const total = physics.world.bodies.len(), rows = []
    const play = g.sound.play.bind(g.sound), heard = []
    g.sound.play = (id, cue) => { heard.push(id); play(id, cue) }
    let hz = 60, run
    const advance = (n = 1) => step(n, 1 / hz, false)
    const need = (ok, why) => { if (!ok) throw Error([hz, run, why, JSON.stringify(body.translation()), free().length].join(' ')) }
    function prepare(yaw = 0) {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      advance(12)
      need(loaded(car) && loaded(other) && !free().length, 'reset left loose cargo')
      const { p, q } = car.home
      const at = new T.Vector3(-1.68, 0, -.432).applyQuaternion(q).add(p)
      const d = new T.Vector3(1, 0, 0).applyQuaternion(q)
      g.stroll(at, Math.atan2(d.x, -d.z), false, () => {})
      advance(18)
      input.press('KeyC')
      input.release('KeyC')
      advance()
      bot.transfer(true)
      need(g.state.fling.foot.drive.car === car, 'wrong car')
      wall.body.setEnabled(run !== 'traffic' && run !== 'blast')
      wall.body.setTranslation(new T.Vector3(x, run === 'beam' ? 2.64 : .67, -98), true)
      body.setTranslation({ x, y: .71, z }, true)
      body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      advance(hz / 2)
      heard.length = 0
    }
    for (hz of [30, 60, 120]) {
      for (run of ['nudge', 'front', 'back', 'beam', 'blast']) {
        prepare(run === 'back' ? Math.PI : 0)
        const speed = run === 'nudge' ? 6 : run === 'beam' ? 8.7 : 16
        if (run === 'blast') car.spec.onStrike(car, { by: null, at: new T.Vector3().copy(body.translation()),
          v: new T.Vector3(0, 0, 22), speed: 22 })
        else body.setLinvel({ x: 0, y: 0, z: speed }, true)
        for (let n = 0; n < hz * 1.4 && !free().length; n++) advance()
        if (run === 'nudge') {
          need(a.wear.damaged && loaded(car) && !free().length, 'minor bump lost cargo or missed the wall')
          continue
        }
        need(empty(car) && loaded(other) && heard.includes('snap'), 'rack, sound or motor')
        const [box, bag] = free()
        need(free().length === 2 && box.name === 'Moving box' && bag.name === 'Suitcase', 'wrong parts')
        const starts = free().map(t => new T.Vector3().copy(t.body.translation()))
        need(starts[1].y > starts[0].y && starts[0].y > 1.71, 'wrong release point')
        need(free().every(t => t.body.isDynamic() && t.spec.object.visible), 'inert parcel')
        const by = box.body.linvel(), sy = bag.body.linvel()
        if (run === 'blast') need(by.y > 7 && sy.y > 9, 'blast drove load into roof')
        if (run === 'front' || run === 'back') need(by.z > 4 && sy.z > by.z, 'lost forward momentum')
        rows.push({ hz, run, carton: by.z.toFixed(2), case: sy.z.toFixed(2), lift: sy.y.toFixed(2) })
        // At 30 Hz a second contact with the beam can already be
        // braking the spin. Measure the tumble over the whole fall.
        const turns = free().map(t => new T.Quaternion().copy(t.body.rotation()))
        const tipped = [0, 0]
        for (let i = 0; i < 20; i++) {
          advance(hz / 10)
          free().forEach((t, j) => {
            const q = new T.Quaternion().copy(t.body.rotation())
            tipped[j] = Math.max(tipped[j], turns[j].angleTo(q))
          })
        }
        need(tipped.every(v => v > .28), 'parcel did not tumble')
        need(free().every((t, i) => t.body.translation().y > 0 && starts[i].distanceTo(t.body.translation()) > .32),
          'buried or tethered')
        need(physics.world.bodies.len() === total && free().length === 2, 'duplicate spill')
        car.spec.collision.refit(car)
        need(!a.wear.damaged && empty(car) && free().length === 2, 'repair recovered lost parcels')
      }
    }
    run = 'traffic'
    prepare()
    const point = new T.Vector3(x, .68, z + 4.5)
    const prop = moving.thing
    // Keep a constant approach speed so the other driver cannot brake.
    prop.appear(point)
    prop.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI), true)
    town.site.cabins.board(prop)
    body.setLinvel({ x: 0, y: 0, z: 19 }, true)
    for (let n = 0; n < 50 && prop.state === 'home'; n++) {
      prop.before.set(0, 0, -10)
      point.z -= 10 / hz
      prop.body.setNextKinematicTranslation(point)
      advance()
    }
    need(prop.state === 'loose' && empty(prop) && empty(car) && free().length === 4, 'two-car crash')
    moving.leave()
    prop.appear(prop.home.p)
    town.site.cabins.board(prop)
    need(loaded(prop) && empty(car) && free().length === 2, 'one traffic car reset the other')
    moving.leave()
    town.reset()
    need(!free().length && loaded(car) && physics.world.bodies.len() === total, 'world grew or did not reset')
    return rows
  })
  assert.deepEqual(errors, [])
  console.table(rows)
} finally {
  await browser.close()
}
