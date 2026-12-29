// Drive the same hatch and van over a kerb from either side. The gas
// main should only throw its covers when the pressure reaches them.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const result = await page.evaluate(() => {
    const { game: g, step, input, THREE: T } = clod
    const { town, physics } = g, { streets, traffic } = town.life
    const wait = (n = 1, hz = 60) => step(n, 1 / hz, false)
    function start() {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      town.reset()
      g.play('roam')
      streets.step = () => {}
      for (const { actor } of streets.people) actor.leave()
      traffic.most = 0
      for (const { car } of traffic.drivers) car.leave()
      wait(24)
    }
    const vec = new T.Vector3(), up = new T.Vector3(0, 1, 0)
    const runs = []
    town.site.add({ name: 'Barrier', nature: 'fixed', cover: 'street', at: [78.88, 1, -98],
      value: 0, shapes: [{ kind: 'box', half: [2, 1, .43] }] })
    for (const name of ['Family hatchback', "Plumber's van"]) {
      start()
      const car = town.parked.find(c => c.name === name)
      const { body, spec: { axles } } = car
      if (axles.truck) {
        const { p, q } = car.home
        const hand = new T.Vector3(-1.68, 0, .72).applyQuaternion(q).add(p)
        const dir = new T.Vector3(1, 0, 0).applyQuaternion(q)
        g.stroll(hand, Math.atan2(dir.x, -dir.z), false, () => {})
        wait(22)
      }
      input.press('KeyC')
      input.release('KeyC')
      wait()
      bot.transfer(true)
      const driver = g.state.fling.foot.drive
      if (driver.car !== car) throw Error('Did not board ' + name)
      // A car driving parallel to the kerb must not lean onto a hidden ramp.
      input.press('KeyW')
      for (let i = 0; i < 50; ++i) {
        wait()
        const q = body.rotation()
        if (Math.hypot(q.x, q.z) > .024) throw Error('Leaning away from the kerb ' + name)
      }
      input.release('KeyW')
      // Leave the same clear approach for the longer van as the hatch.
      for (const other of town.parked) if (other !== car) other.remove()
      function cross(route, speed, hz, approach = 3.3) {
        const missing = axles.wear.missing
        const down = route === 'down', lid = route === 'lid', reverse = route === 'reverse'
        const side = route === 'side', diagonal = route === 'diagonal'
        const yaw = down || reverse ? 0 : side ? Math.PI / 2 : Math.PI - (diagonal ? .51 : 0)
        const way = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(reverse ? -1 : 1)
        const x = lid ? axles.truck ? .68 : .62 : diagonal ? -.65 : side ? 5 : 0
        const z = side ? -22 : lid ? -30 : -40
        const p = new T.Vector3(x, (axles.truck ? .84 : .69) + (down ? .14 : 0), z).addScaledVector(way, -approach)
        body.setTranslation(p, true)
        body.setRotation(new T.Quaternion().setFromAxisAngle(up, yaw), true)
        body.setLinvel(vec.set(0, 0, 0), true)
        body.setAngvel(vec, true)
        car.before.copy(vec)
        wait(25)
        const from = body.translation()
        body.setLinvel(vec.copy(way).multiplyScalar(speed), true)
        const key = reverse ? 'KeyS' : 'KeyW'
        input.press(key)
        let rise = 0, tilt = 0, air = 0, distance = 0, height = 0
        const finish = side ? 5 : 8.55
        for (let t = 0; t < hz * (missing ? 4 : 2) && distance < finish; ++t) {
          wait(1, hz)
          const at = body.translation(), q = body.rotation()
          distance = vec.copy(at).sub(from).dot(way)
          height = at.y - from.y
          rise = Math.max(rise, height)
          tilt = Math.max(tilt, 2 * Math.asin(Math.hypot(q.x, q.z)) * 180 / Math.PI)
          air = Math.max(air, driver.hung)
        }
        input.release(key)
        const row = { name, route, speed, hz, approach, distance, rise, height, tilt, air, missing }
        if (driver.car !== car || (missing ? axles.wear.missing !== missing : axles.wear.damaged) || distance < finish ||
          (lid ? rise > .012 || tilt > 1 : rise > (down ? .1 : .29) || tilt > 9 ||
            (down ? height > -.05 : height < .1)) || air > .065) {
          throw Error('Rough crossing ' + JSON.stringify({ ...row, wear: axles.wear }))
        }
        runs.push(row)
      }
      for (const [speed, hz] of [[0, 30], [14, 60], [22, 120], [29, 60]]) {
        cross('up', speed, hz)
        cross('diagonal', speed, hz)
        cross('lid', speed, hz)
      }
      cross('reverse', 2, 60)
      cross('down', 11, 120)
      // Shift the leading axle relative to the lip at each substep.
      cross('down', 11, 60, 3.6)
      cross('down', 18, 30, 3.46)
      cross('down', 22, 120, 3.72)
      cross('side', 11, 30)
      cross('side', 19, 60, 3.6)
      cross('side', 23, 120)
      // A broken corner reaches the kerb ahead of the exposed hub.
      const groups = car.colliders.map(c => [c.collisionGroups(), c.solverGroups()])
      body.setTranslation({ x: 81.34, y: axles.truck ? .86 : .71, z: -103 }, true)
      body.setRotation(new T.Quaternion(), true)
      body.setLinvel(vec.set(0, 0, 0), true)
      body.setAngvel(vec, true)
      wait(30)
      body.setLinvel({ x: 0, y: 0, z: 22 }, true)
      wait(90)
      if (axles.wear.missing !== 1) throw Error('Expected one missing wheel on ' + name)
      cross('side', 0, 30)
      cross('side', 9, 60)
      cross('side', 13, 120)
      // The rounded edge must never take the impact when a damaged
      // car is thrown onto a slab. Land on its still intact rear.
      const previous = axles.wear.last
      body.setTranslation({ x: 0, y: 3.35, z: -44.5 }, true)
      body.setRotation(new T.Quaternion().setFromAxisAngle(vec.set(1, 0, 0), -Math.PI / 2), true)
      body.setLinvel({ x: 0, y: -12, z: 0 }, true)
      body.setAngvel(vec.set(0, 0, 0), true)
      wait(28)
      if (axles.wear.last <= previous || axles.wear.rear.crease < .1) throw Error('Hard landing went unrecorded on ' + name)
      town.reset()
      if (car.colliders.some((c, i) => c.collisionGroups() !== groups[i][0] || c.solverGroups() !== groups[i][1]))
        throw Error('Damaged chassis after reset')
    }
    start()
    const lids = physics.things.filter(t => t.name === 'Manhole cover')
    const seated = () => {
      if (lids.length !== 7 || lids.some(t => t.body.isEnabled() || !t.spec.object.visible ||
        t.spec.object.position.distanceTo(t.home.p) > .001)) throw Error('Unseated cover')
    }
    seated()
    const valve = physics.things.find(t => t.name.startsWith('Gas valve'))
    const when = town.site.time, times = []
    g.state.fling.first(valve, 10)
    for (let frame = 0; frame < 600 && times.length < lids.length; ++frame) {
      wait()
      const elapsed = town.site.time - when
      for (let i = times.length; i < lids.length; ++i) {
        const lid = lids[i]
        if (!lid.body.isEnabled()) continue
        const p = lid.body.translation()
        if (i !== times.length || Math.abs(elapsed - (.8 + i * .5)) > .04 ||
          Math.hypot(p.x - lid.home.p.x, p.z - lid.home.p.z) > .05 || lid.body.linvel().y < 6)
          throw Error('Cover out of sequence ' + JSON.stringify({ i, elapsed, p, times }))
        times.push(elapsed)
      }
    }
    if (times.length !== 7) throw Error('Stopped after cover ' + times.length)
    wait(14)
    if (lids[6].body.translation().y < 1) throw Error('Last cover failed to rise')
    town.reset()
    if (bot.away()) throw Error('Town still reports damage after resetting the gas main')
    wait(12)
    seated()
    return { crossings: runs.length, lidRise: Math.max(...runs.filter(r => r.route === 'lid').map(r => r.rise)),
      peak: Math.max(...runs.map(r => r.rise)), tilt: Math.max(...runs.map(r => r.tilt)), times }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
