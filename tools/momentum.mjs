// A route-following body acts as if it has infinite mass until the first
// knock. Measure both velocities on the step it comes free.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 834, height: 481 })
try {
  const rows = await page.evaluate(() => {
    const { game: g, step, input, THREE: T } = clod
    const { town } = g
    const wait = (n = 1) => step(n, 1 / 120, false)
    const x = 78.88, z = -103
    const rows = []
    const { streets } = town.life
    streets.step = () => {}
    const pedestrian = (i, at) => {
      const { actor } = streets.people[i]
      actor.cast(actor.who, at, 0, 'Near miss')
      actor.thing.before.set(0, 0, 0)
      return actor.thing
    }
    function startCar() {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.wild = false
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(12)
      input.press('KeyC')
      input.release('KeyC')
      wait()
      bot.transfer(true)
      const car = g.state.fling.foot.drive.car
      const { body } = car
      body.setTranslation({ x, y: .71, z }, true)
      body.setRotation(new T.Quaternion(), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      wait(60)
      return car
    }
    for (const [weight, speed, target, side, across = 0] of [
      [24, 14, 0, 0], [24, 14, 0, .83], [24, 12, 1.5, 0],
      [24, 3.62, 0, 0], [340, 14, -8, 0], [340, 13.5, 5.5, 0],
      [520, 11.7, -9, 0], [340, 0, -11, 0],
      [24, 13.5, 0, -.12, 2.3], [340, 14, 0, -.63, 8], [520, 15, 0, .53, -7.5],
    ]) {
      const car = startCar(), { body } = car
      const light = weight < 100
      // Use actual traffic bodies, but take over just this leg so they
      // cannot avoid the test by stopping early. Keep the same constant
      // velocity right up to the contact.
      const start = new T.Vector3(x + side, .85, z + (light ? 2.56 : across ? 3.45 : 4.36))
      const prop = light ? pedestrian(0, start) :
        town.life.traffic.drivers.find(d => d.car.thing.mass === weight).car.thing
      if (!light) prop.appear(start.setY(prop.home.p.y))
      prop.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.atan2(across, target)), true)
      body.setLinvel({ x: 0, y: 0, z: speed }, true)
      let frame = 0
      while (prop.state === 'home' && frame < 100) {
        prop.before.set(across, 0, target)
        prop.body.setNextKinematicTranslation(start.clone().addScaledVector(prop.before, ++frame / 120))
        wait()
      }
      if (prop.state !== 'loose') throw Error('missed fixture · ' + [weight, speed, target])
      const incoming = car.before.z
      const expected = (incoming * car.mass + target * weight) / (car.mass + weight)
      const after = body.linvel().z, released = prop.body.linvel().z
      const continued = prop.body.linvel().x, drift = body.linvel().x
      const lateral = ((drift - car.before.x) * car.mass + (continued - across) * weight) / (car.mass + weight)
      const wobble = Math.abs(body.angvel().y)
      const damage = car.spec.axles.wear.damaged
      const error = (after * car.mass + released * weight) / (car.mass + weight) - expected
      wait(10)
      const coast = body.linvel().z
      rows.push({ weight, incoming, target, side, expected, after, released, wobble, damage, error, coast, across, continued, drift, lateral })
    }
    // Both corners hit while the car is reversing or spinning in place.
    // Then meet two people on the very same physics step.
    const turns = []
    for (const [speed, spin, side, distance, count = 1] of [
      [0, 7, -.66, 2.03], [-2.7, 10, -.74, 2.021], [-2.75, -10, .74, 2.023], [14, 0, -.42, 2.56, 2],
    ]) {
      const car = startCar(), { body } = car
      const people = Array.from({ length: count }, (_, i) =>
        pedestrian(i, new T.Vector3(x + side + i * .84, .85, z + distance)))
      body.setLinvel({ x: 0, y: 0, z: speed }, true)
      body.setAngvel({ x: 0, y: spin, z: 0 }, true)
      for (let i = 0; i < 25 && people.every(p => p.state === 'home'); i++) wait()
      const pushed = people.map(t => t.state === 'loose' ? t.body.linvel().z : 0)
      const net = car.mass * (body.linvel().z - car.before.z) + people[0].mass * pushed.reduce((a, b) => a + b)
      turns.push({ speed, spin, pushed, turn: body.angvel().y, net })
    }
    return { straight: rows, turns }
  })
  assert.deepEqual(errors, [])
  console.table(rows.straight.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]))))
  for (const r of rows.straight) {
    assert.ok(Math.abs(r.error) < .65 && Math.abs(r.lateral) < .45, 'lost momentum · ' + JSON.stringify(r))
    assert.ok(r.after <= r.expected + .78 && r.after >= r.expected - 1.52, 'uncanny rebound · ' + JSON.stringify(r))
    assert.ok(Math.abs(r.coast - r.after) < 1.45, 'second impact · ' + JSON.stringify(r))
    if (r.weight === 24) assert.ok(!r.damage && r.wobble < 1.4 && Math.abs(r.drift) < .8, 'light impact spun or broke car')
    if (r.across) assert.ok(r.continued / r.across > .4, 'crossing body lost all forward speed')
    if (r.weight >= 340 && r.target <= 0) assert.ok(r.damage, 'car did not crumple')
  }
  console.table(rows.turns)
  for (const r of rows.turns) {
    assert.ok(r.pushed.every(v => v > (r.spin ? 1.8 : 11)), 'pulled backwards or missed · ' + JSON.stringify(r))
    assert.ok(Math.abs(r.net) < 50, 'momentum change · ' + JSON.stringify(r))
    if (r.spin) assert.ok(r.turn / r.spin > .56 && r.turn / r.spin < 1, 'lost the spin')
  }
} finally { await browser.close() }
