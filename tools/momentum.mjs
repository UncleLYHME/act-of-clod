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
    for (const [weight, speed, target, side, across = 0] of [
      [24, 14, 0, 0], [24, 14, 0, .83], [24, 12, 1.5, 0],
      [24, 3.62, 0, 0], [340, 14, -8, 0], [340, 13.5, 5.5, 0],
      [520, 11.7, -9, 0], [340, 0, -11, 0],
      [24, 13.5, 0, -.12, 2.3], [340, 14, 0, -.63, 8], [520, 15, 0, .53, -7.5],
    ]) {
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
      const light = weight < 100
      // Use actual traffic bodies, but take over just this leg so they
      // cannot avoid the test by stopping early. Keep the same constant
      // velocity right up to the contact.
      const prop = light ? town.site.add({ name: 'Moving test body', nature: 'moved', offstage: true,
        at: [x + side, .86, z + 2.56], cover: 'people', value: 0, mass: weight, grip: 12, bounce: .35,
        shapes: [{ kind: 'post', h: 1.1, r: .27, at: [0, -.28, 0] }] }) :
        town.life.traffic.drivers.find(d => d.car.thing.mass === weight).car.thing
      const start = new T.Vector3(x + side, prop.home.p.y, z + (light ? 2.56 : across ? 3.45 : 4.36))
      prop.appear(start)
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
    return rows
  })
  assert.deepEqual(errors, [])
  console.table(rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v]))))
  for (const r of rows) {
    assert.ok(Math.abs(r.error) < .65 && Math.abs(r.lateral) < .45, 'lost momentum · ' + JSON.stringify(r))
    assert.ok(r.after <= r.expected + .78 && r.after >= r.expected - 1.52, 'uncanny rebound · ' + JSON.stringify(r))
    assert.ok(Math.abs(r.coast - r.after) < 1.45, 'second impact · ' + JSON.stringify(r))
    if (r.weight === 24) assert.ok(!r.damage && r.wobble < 1.4 && Math.abs(r.drift) < .8, 'light impact spun or broke car')
    if (r.across) assert.ok(r.continued / r.across > .4, 'crossing body lost all forward speed')
    if (r.weight >= 340 && r.target <= 0) assert.ok(r.damage, 'car did not crumple')
  }
} finally { await browser.close() }
