// The same start, input and braking speed on different roads. No traffic to shove the car.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const { keyboard } = page
  const step = (n = 1) => page.evaluate(n => clod.step(n, 1 / 60, false), n)
  const tap = async key => {
    const boarding = key === 'c' && await page.evaluate(() => !clod.game.state.fling.foot.drive.car)
    await keyboard.press(key)
    await step()
    if (key === 'c') await page.evaluate(value => bot.transfer(value), boarding)
  }
  const start = async weather => {
    await page.evaluate(weather => {
      const { game: g, step } = clod
      bot.clean()
      g.setting({ mode: 'roam', weather, time: 'day' })
      g.play('roam')
      const { traffic, streets } = g.town.life
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      // A pedestrian crossing the bonnet changes the measured stopping
      // distance and can look like reverse input on a sideways drag.
      streets.tick = Infinity
      for (const { actor } of streets.people) actor.leave()
      step(10, 1 / 60, false)
    }, weather)
    await tap('c')
    assert.equal(await page.evaluate(() => clod.game.state.fling.foot.drive.car?.name), 'Family hatchback')
  }

  await start('clear')
  const suspension = await page.evaluate(() => {
    const { game: g, step, input, THREE: T } = clod, car = g.state.fling.foot.drive.car
    const { axles, object } = car.spec, cabins = g.town.site.cabins, rig = cabins.rigs.get(car)
    const seat = new T.Vector3(...car.spec.cabin.seats[0].at)
    seat.y -= 0.15
    let drift = 0, lift = 0, pitch = 0, roll = 0, brake = 0, jump = 0, grip = 0
    const r = axles.chassis.rotation, matrix = new T.Matrix4(), centre = new T.Vector3()
    const spokes = rig.dashboard.spokes, palm = new T.Vector3(), along = new T.Vector3()
    for (let i = 0; i < 160; i++) {
      if (i === 0) input.press('KeyA')
      if (i === 20) input.release('KeyA')
      if (i === 25) input.press('KeyW')
      if (i === 58) input.press('KeyA')
      if (i === 75) { input.release('KeyA'); input.release('KeyW'); input.press('Space') }
      if (i === 115) input.release('Space')
      const x = r.x, z = r.z
      step(1, 1 / 60, false)
      if (i < 25 && (r.x || r.z)) throw new Error('stationary car leaned when steering')
      jump = Math.max(jump, Math.abs(r.x - x), Math.abs(r.z - z))
      pitch = Math.min(pitch, r.x)
      brake = Math.max(brake, r.x)
      roll = Math.max(roll, r.z)
      axles.root.updateMatrixWorld(true)
      const body = axles.chassis.matrixWorld
      drift = Math.max(drift, seat.clone().applyMatrix4(body).distanceTo(g.ragdoll.limbs.pelvis.body.translation()))
      for (const side of [-1, 1]) {
        const fingers = g.doll.hands[side > 0 ? 'L' : 'R']
        if (!fingers.visible) throw Error('released the steering wheel')
        fingers.getWorldPosition(palm)
        const rim = centre.set(.125 * side, 0, 0).applyMatrix4(spokes.matrixWorld)
        grip = Math.max(grip, rim.distanceTo(palm))
        const knuckles = along.set(1, 0, 0).transformDirection(fingers.matrixWorld)
        const tangent = centre.set(0, side, 0).transformDirection(spokes.matrixWorld)
        if (!(knuckles.dot(tangent) > .999)) throw Error('wrist lost steering angle')
      }
      for (const { slot, pane } of rig.windows) {
        cabins.mesh.getMatrixAt(slot, matrix)
        const at = new T.Vector3(...pane.at).applyMatrix4(body)
        drift = Math.max(drift, centre.setFromMatrixPosition(matrix).distanceTo(at))
      }
      if (i > 40) for (const wheel of axles.tyres) {
        lift = Math.max(lift, Math.abs(centre.setFromMatrixPosition(wheel.matrixWorld).y - axles.radius))
      }
    }
    return { pitch, roll, brake, jump, drift, grip, lift, rest: Math.hypot(r.x, r.z), caseStowed: !!g.doll.slot && !g.doll.grasp.visible && g.doll.bag.visible, mounted: axles.root === object }
  })
  console.log('Suspension', suspension)
  assert.ok(suspension.pitch < -0.02 && suspension.brake > 0.03 && suspension.roll > 0.02)
  assert.ok(suspension.rest < 0.001 && suspension.jump < 0.012)
  assert.ok(suspension.lift < 0.002 && suspension.drift < 0.00001 && suspension.grip < .00001 && suspension.caseStowed && suspension.mounted)
  await tap('c')
  assert.ok(await page.evaluate(() => clod.game.doll.grasp.visible && !clod.game.doll.slot))

  await start('clear')
  const dials = await page.evaluate(() => {
    const { game: g, input, step } = clod
    const drive = g.state.fling.foot.drive
    const { instruments: d } = g.town.site.cabins.rigs.get(drive.car).dashboard
    const read = dial => (2.29 - dial.rotation.z) / 4.58
    let high = 0, back = 0
    for (const [key, n] of [['KeyW', 56], ['Space', 45], ['KeyS', 36]]) {
      input.press(key)
      for (let i = 0; i < n; i++) {
        step(1, 1 / 60, false)
        const speed = 100 * read(d.speed)
        if (!d.group.visible || Math.abs(speed - g.guide.speed) > .51) throw Error('wrong dial speed ' + [speed, g.guide.speed])
        if (Math.abs(8 * read(d.revs) - (.84 + 6.24 * drive.revs)) > .001) throw Error('revs lagging behind engine')
        high = Math.max(speed, high)
        if (drive.gear === 'R') back = Math.max(speed, back)
      }
      input.release(key)
    }
    input.press('KeyC')
    input.release('KeyC')
    step(1, 1 / 60, false)
    bot.transfer(false)
    return { high, back, off: [read(d.speed), read(d.revs)] }
  })
  assert.ok(dials.high > 25 && dials.back > 8, JSON.stringify(dials))
  assert.deepEqual(dials.off, [0, 0])

  await start('rain')
  const sweep = await page.evaluate(() => {
    const { game: g, step, THREE: T } = clod, car = g.state.fling.foot.drive.car
    const { cabins } = g.town.site, { dashboard } = cabins.rigs.get(car)
    const blades = dashboard.blades.map(b => b.arm)
    const angles = () => blades.map(b => b.rotation.z)
    const travel = [0, 0, 0]
    for (let i = 0; i < 140; i++) {
      step(1, 1 / 60, false)
      angles().forEach((angle, j) => { travel[j] = Math.max(angle, travel[j]) })
    }
    g.town.life.lights.calm = true
    step(75, 1 / 60, false)
    const parked = angles()
    g.town.life.lights.calm = false
    const at = new T.Vector3(0, 0.64, -1.22).applyQuaternion(car.spec.object.quaternion).add(car.spec.object.position)
    cabins.strike(car, { at, speed: 5, v: new T.Vector3(0, 0, 5), by: null })
    step(2, 1 / 60, false)
    return { travel, parked, left: blades.map(b => b.visible) }
  })
  assert.ok(sweep.travel[0] > 1.58 && sweep.travel[0] === sweep.travel[1] && sweep.travel[2] > 2.9)
  assert.ok(sweep.parked.every(z => Math.abs(z - 0.07) < 1e-5))
  assert.deepEqual(sweep.left, [true, true, false])

  const stops = []
  for (const weather of ['clear', 'rain', 'snow']) {
    await start(weather)
    await page.evaluate(() => clod.game.state.fling.foot.drive.car.body.setLinvel({ x: 0, y: 0, z: -10 }, true))
    await keyboard.down('Space')
    const report = await page.evaluate(() => {
      const { game: g, step } = clod, w = g.walker, car = g.state.fling.foot.drive.car
      const z = car.body.translation().z
      let frames = 0
      do { step(1, 1 / 60, false); frames++ } while (Math.abs(w.vel.z) > 0.1 && frames < 90)
      return { distance: z - w.pos.z, frames, gear: g.guide.gear, lights: car.spec.axles.braking, damage: g.state.fling.claim.total }
    })
    await keyboard.up('Space')
    console.log(weather, report)
    assert.equal(report.gear, 'Brake')
    assert.ok(report.lights && report.frames < 85 && !report.damage)
    stops.push(report.distance)
  }
  assert.ok(stops[0] > 1.8 && stops[1] > stops[0] * 1.25 && stops[2] > stops[1] * 1.19)
  // A sideways drag on glass rarely tracks a perfect horizontal line.
  const speeds = []
  for (const y of [0, 0.02, -0.02, -0.4, -1]) {
    await start('clear')
    speeds.push(await page.evaluate(y => {
      const { game: g, input, step } = clod
      g.state.fling.foot.drive.car.body.setLinvel({ x: 0, y: 0, z: -10 }, true)
      Object.assign(input.stick, { x: 0.65, y })
      step(12, 1 / 60, false)
      input.stick.x = input.stick.y = 0
      if (g.state.fling.claim.total) throw Error('impact during steering check')
      return Math.hypot(g.walker.vel.x, g.walker.vel.z)
    }, y))
  }
  const [coast, up, down, partial, full] = speeds
  console.log('Steering with neutral, slight up/down, partial and full reverse', speeds)
  assert.ok(coast > 8 && Math.abs(coast - up) < 0.05 && Math.abs(coast - down) < 0.05)
  assert.ok(partial < coast - 0.5 && full < partial - 0.5)
  // A light touch on reverse should not squeal or smoke like a panic stop.
  await start('clear')
  const skid = await page.evaluate(() => {
    const { game: g, input, step } = clod, drive = g.state.fling.foot.drive, tracks = g.town.tracks
    drive.car.body.setLinvel({ x: 0, y: 0, z: -12 }, true)
    input.stick.y = -0.1
    step(3, 1 / 60, false)
    const light = [drive.slip, drive.skid, drive.spray, tracks.mesh.visible]
    input.stick.y = -1
    step(2, 1 / 60, false)
    const hard = [drive.slip, drive.skid, drive.spray]
    step(6, 1 / 60, false)
    input.stick.y = 0
    return { light, hard, strips: tracks.mesh.geometry.drawRange.count / 6 }
  })
  assert.ok(skid.light[0] < 2.6 && skid.light[1] <= 0 && skid.light[2] <= 0 && !skid.light[3], JSON.stringify(skid))
  assert.ok(skid.hard[0] > 2.6 && skid.hard[1] > 0 && skid.hard[2] > 0, JSON.stringify(skid))
  assert.ok(skid.strips >= 4 && !(skid.strips % 2), JSON.stringify(skid))
  await start('clear')
  await keyboard.down('a')
  await step(30)
  await keyboard.up('a')
  const wheels = await page.evaluateHandle(() => clod.game.state.fling.foot.drive.car.spec.axles)
  const angle = () => wheels.evaluate(axles => axles.steer)
  const lock = await angle()
  await tap('c')
  assert.ok(!(await wheels.evaluate(axles => axles.occupied)))
  const parkedAngle = await angle()
  await tap('c')
  assert.ok(Math.abs(await angle() - parkedAngle) < .001, 'steering jumped on taking the wheel')
  await step()
  const back = await angle()
  assert.ok(await wheels.evaluate(axles => axles.occupied))
  assert.ok(lock > 0.5 && parkedAngle > 0.35 && back > 0.24 && back < parkedAngle, JSON.stringify({ lock, parkedAngle, back }))
  await step(30)
  assert.ok(Math.abs(await angle()) < 0.002)
  await wheels.dispose()
  await start('clear')
  await step(40)
  const lens = () => page.evaluate(() => clod.camera.position.z - clod.game.walker.pos.z)
  assert.ok(await lens() > 3)
  await keyboard.down('Shift')
  await step()
  assert.ok(await lens() < -3)
  await tap('f')
  assert.ok(await page.evaluate(() => clod.game.state.fling.foot.drive.horn > 0))
  await keyboard.up('Shift')
  await step()
  assert.ok(await lens() > 3)

  await keyboard.down('ArrowUp')
  await step(36)
  await keyboard.up('ArrowUp')
  const coasting = await page.evaluate(() => {
    const { game: g, step } = clod, drive = g.state.fling.foot.drive
    const high = g.guide.speed, revs = drive.revs
    step(24, 1 / 60, false)
    return { high, revs, low: g.guide.speed }
  })
  assert.ok(coasting.high > coasting.low && coasting.low > 12 && coasting.revs > 0.5)
  await keyboard.down('Space')
  await step(30)
  await keyboard.up('Space')
  await keyboard.down('ArrowDown')
  await step(18)
  await keyboard.up('ArrowDown')
  assert.equal(await page.evaluate(() => clod.game.guide.gear), 'R')
  assert.ok(await page.evaluate(() => clod.game.state.fling.foot.drive.car.spec.axles.backing))
  await keyboard.down('Space')
  await step(22)
  await keyboard.up('Space')
  await tap('c')
  // The left door skims a bin. Its side cannot hold the player's weight.
  const out = await page.evaluate(() => {
    const g = clod.game, w = g.walker
    return { foot: !g.state.fling.foot.drive.car, grounded: w.grounded, x: w.pos.x, y: w.pos.y }
  })
  assert.ok(out.foot && out.grounded && out.x > 5 && Math.abs(out.y - 1.02) < 0.06, JSON.stringify(out))
  const engaged = () => page.evaluate(() => clod.game.town.parked.flatMap(t => {
    const { braking, backing } = t.spec.axles, grip = t.spec.friction ?? .6
    const friction = t.colliders.map(c => c.friction())
    if (!braking && !backing && friction.every(f => Math.abs(f - grip) < 1e-4)) return []
    return [{ name: t.name, id: t.id, braking, backing, grip, friction }]
  }))
  assert.deepEqual(await engaged(), [])
  await tap('c')
  assert.equal(await page.evaluate(() => clod.game.state.fling.foot.drive.car?.name), 'Family hatchback')
  await keyboard.down('Space')
  await step(5)
  assert.deepEqual((await engaged()).map(c => [c.name, c.braking]), [['Family hatchback', true]])
  await page.evaluate(() => clod.game.toMenu())
  await keyboard.up('Space')
  assert.deepEqual(await engaged(), [])
  // The orbiting receipt must keep the occupant in the moving seat.
  for (const key of ['Enter', 'r']) {
    await start('clear')
    const car = await page.evaluateHandle(() => {
      const { game: g } = clod
      g.state.fling.claim.feat('Test fare', 150)
      g.state.fling.foot.drive.car.body.setLinvel({ x: 0, y: 0, z: -6 }, true)
      return g.state.fling.foot.drive.car
    })
    await tap(key)
    await page.evaluate(key => bot.confirm(key === 'Enter' ? 'sling' : 'restart'), key)
    await step(45)
    const filed = await car.evaluate(car => {
      const { game: g, THREE: T } = clod
      const seat = new T.Vector3(...car.spec.cabin.seats[0].at)
      seat.y -= 0.15
      seat.applyQuaternion(car.body.rotation()).add(car.body.translation())
      const pelvis = g.ragdoll.limbs.pelvis.body
      return [g.state.kind, g.doll.root.scale.x, pelvis.collider(0).collisionGroups(), seat.distanceTo(pelvis.translation())]
    })
    await car.dispose()
    assert.deepEqual(filed.slice(0, 3), ['claim', 0.72, 0], 'driver on the receipt ' + filed)
    assert.ok(filed[3] < 0.003, 'driver slipped out of the seat')
    await page.evaluate(() => clod.game.toMenu())
    await step()
    assert.ok(await page.evaluate(() => clod.game.ragdoll.limbs.pelvis.body.collider(0).collisionGroups() !== 0))
  }
  // The left turn by the parked hatchback takes the chase camera straight
  // through the flowers. Compare actual pixels against an unobstructed view.
  const basket = await page.evaluate(() => {
    const { game: g, camera, renderer, post } = clod, gl = renderer.getContext()
    const lamp = g.town.site.lamps.find(t => t.home.p.x === -5.6 && t.home.p.z === 32.5)
    const object = lamp.spec.object, aim = lamp.home.p.clone()
    aim.x += 0.42
    aim.y += 1.42
    const patch = (visible) => {
      object.visible = visible
      g.town.draw(0, camera)
      post.render(0)
      const pixels = new Uint8Array(80 * 80 * 4)
      gl.readPixels(gl.drawingBufferWidth / 2 - 40, gl.drawingBufferHeight / 2 - 40, 80, 80, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    return [3.2, 0.45, 3.2].map(d => {
      camera.position.copy(aim).setZ(aim.z + d)
      camera.lookAt(aim)
      camera.updateMatrixWorld()
      const seen = patch(true), clear = patch(false)
      object.visible = true
      return seen.reduce((sum, v, i) => sum + Math.abs(v - clear[i]), 0) / seen.length
    })
  })
  assert.ok(basket[0] > 1 && basket[1] < 0.5 && basket[2] > 1, 'lamp coverage before, during and after passing ' + basket)
  assert.deepEqual(errors, [])
  console.log('Road, brake lights, rear view, horn, coasting, reverse, pavement exit, reset and foreground lamp passed.', basket)
} finally { await browser.close() }
