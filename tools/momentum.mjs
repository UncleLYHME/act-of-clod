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
    const traffic = []
    for (const [weight, speed, target, side, across = 0, looseBar] of [
      [24, 14, 0, 0], [24, 14, 0, .83], [24, 12, 1.5, 0],
      [24, 3.62, 0, 0], [340, 14, -8, 0], [340, 13.5, 5.5, 0],
      [520, 11.7, -9, 0], [340, 0, -11, 0],
      [24, 13.5, 0, -.12, 2.3], [340, 14, 0, -.63, 8], [520, 15, 0, .53, -7.5],
      [340, 20, -8, 0, 0, 'front'], [520, 20, 4, 0, 0, 'rear'],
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
      if (looseBar) prop.spec.axles.wear[looseBar].bumper = .97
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
      if (looseBar) {
        const name = looseBar === 'front' ? 'Front bumper' : 'Rear bumper'
        const parts = g.physics.things.filter(t => t.name === name && t.state !== 'gone')
        if (parts.length !== 1) throw Error('expected just the traffic bumper to tear free')
        traffic.push({ looseBar, target, released, part: parts[0].body.linvel().z })
      }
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
    // Both rails break free as one prop. Rapier can report the rail
    // carrying NONE of the load first. Exercise both insertion orders,
    // and light contacts below the damage threshold too.
    const rails = []
    for (const [speed, order, offset = 0, grip = 84] of [
      [3.7, -1], [3.7, 1], [13.8, -1], [13.8, 1], [13.8, 1, .91], [13.8, -1, -.91],
      [13.8, -1, 0, 640],
    ]) {
      const car = startCar(), { body } = car
      const stand = town.site.add({ name: 'Two rails', nature: 'bolted', cover: 'street',
        at: [x + offset, .56, z + 2.25], offstage: true, mass: 46, grip, bounce: .118, value: 0,
        shapes: [order, -order].map(y => ({ kind: 'box', half: [offset ? .18 : 1.24, .033, .36], at: [0, .19 * y, 0] })) })
      body.setLinvel({ x: 0, y: 0, z: speed }, true)
      for (let i = 0; i < 25 && stand.state === 'home'; ++i) wait()
      if (stand.state !== 'loose') throw Error('missed the rails')
      const before = car.before.z, after = body.linvel().z, thrown = stand.body.linvel().z
      const spent = (before - after) * car.mass - thrown * stand.mass
      rails.push({ speed, order, offset, grip, before, after, thrown, spent, turn: body.angvel().y, damage: car.spec.axles.wear.damaged })
    }
    // A contact can begin just as the car backs away. The face of
    // the bumper does no work on a person walking out of its path.
    const brushes = []
    for (const [speed, spin, side, pace] of [[-6, 0, .64, .21], [-3, -7, -.64, .4], [-2.7, 10, -.65, -1.2]]) {
      const car = startCar(), { body } = car
      const start = new T.Vector3(x + side, .85, z + (pace < 0 ? 2.048 : 2.022))
      const actor = pedestrian(0, start)
      const f = g.state.fling, hit = f.hit.bind(f)
      let touches = 0
      f.hit = (a, b, v, c) => {
        if ((a.thing === car && b.thing === actor) || (b.thing === car && a.thing === actor)) touches++
        hit(a, b, v, c)
      }
      body.setLinvel({ x: 0, y: 0, z: speed }, true)
      body.setAngvel({ x: 0, y: spin, z: 0 }, true)
      for (let j = 1; j <= 3 && actor.state === 'home'; j++) {
        actor.before.set(0, 0, pace)
        actor.body.setNextKinematicTranslation(start.clone().addScaledVector(actor.before, j / 120))
        wait()
      }
      brushes.push({ pace, touches, state: actor.state, pushed: actor.body.linvel().z })
    }
    // The same nearly loose bumper meets a lamp post. Feed the real
    // contact pair into the game in either order, as Rapier can do.
    const parts = [], physics = g.physics
    const collision = physics.collision.bind(physics)
    for (const carFirst of [true, false]) {
      const car = startCar(), { body } = car
      car.spec.axles.wear.front.bumper = .97
      const post = town.site.add({ name: 'Lamp post', nature: 'bolted', cover: 'street', value: 0,
        at: [x, 2.4, z + 2.42], offstage: true, mass: 60, grip: 210, shapes: [{ kind: 'post', r: .14, h: 4.8 }] })
      let seen = false
      physics.collision = (h1, h2, a, b, hit) => {
        if (a.thing === post && b.thing === car || a.thing === car && b.thing === post) {
          seen = true
          if ((a.thing === car) !== carFirst) return collision(h2, h1, b, a, hit)
        }
        collision(h1, h2, a, b, hit)
      }
      body.setLinvel({ x: 0, y: 0, z: 19 }, true)
      for (let i = 0; i < 12 && post.state === 'home'; i++) wait()
      physics.collision = collision
      const panel = physics.things.find(t => t.name === 'Front bumper' && t.state !== 'gone')
      if (!seen || post.state === 'home' || !panel) throw Error('failed to tear off bumper')
      parts.push({ carFirst, car: body.linvel().z, part: panel.body.linvel().z })
    }
    return { straight: rows, turns, rails, brushes, parts, traffic }
  })
  assert.deepEqual(errors, [])
  console.table(rows.traffic)
  for (const r of rows.traffic) {
    // Both the oncoming car's nose and the receding van's rear face -Z.
    assert.ok(Math.abs(r.released - r.part - 2.44) < .08, 'traffic bumper kept its old velocity')
  }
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
  console.table(rows.rails)
  for (const r of rows.rails) {
    if (r.grip === 640) {
      assert.ok(r.damage && Math.abs(r.after) < .25, 'drove through heavy roots')
      continue
    }
    if (r.offset) assert.ok(r.turn * r.offset > 0 && Math.abs(r.turn) < 1, 'wrong deflection')
    assert.ok(!r.damage && r.after > r.before * .7 && r.thrown > r.before * .72, 'stopped on a light prop')
    assert.ok(r.spent > -20 && r.spent < 130, 'bolts absorbed the wrong impulse · ' + JSON.stringify(r))
  }
  console.table(rows.brushes)
  for (const r of rows.brushes) {
    assert.ok(r.touches, 'missed the passer-by')
    if (r.pace < 0) assert.ok(r.state === 'loose' && r.pushed > 1, 'missed the oncoming walker')
    else assert.ok(r.state === 'home' && Math.abs(r.pushed - r.pace) < .01, 'dragged along while backing away')
  }
  console.table(rows.parts)
  for (const r of rows.parts) {
    assert.ok(r.car > 6 && Math.abs(r.part - r.car - 2.44) < .08, 'bumper left behind after release')
  }
} finally { await browser.close() }
