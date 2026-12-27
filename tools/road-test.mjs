// The same start, input and braking speed on different roads. No traffic to shove the car.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const { keyboard } = page
  const step = (n = 1) => page.evaluate(n => clod.step(n, 1 / 60, false), n)
  const tap = async key => { await keyboard.press(key); await step() }
  const start = async weather => {
    await page.evaluate(weather => {
      const { game: g, step } = clod
      bot.clean()
      g.setting({ mode: 'roam', weather, time: 'day' })
      g.play('roam')
      const traffic = g.town.life.traffic
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      step(10, 1 / 60, false)
    }, weather)
    await tap('c')
    assert.equal(await page.evaluate(() => clod.game.state.fling.foot.drive.car?.name), 'Family hatchback')
  }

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
    const { game: g, input, step } = clod, drive = g.state.fling.foot.drive
    drive.car.body.setLinvel({ x: 0, y: 0, z: -12 }, true)
    input.stick.y = -0.1
    step(3, 1 / 60, false)
    const light = [drive.slip, drive.skid, drive.spray]
    input.stick.y = -1
    step(2, 1 / 60, false)
    input.stick.y = 0
    return { light, hard: [drive.slip, drive.skid, drive.spray] }
  })
  assert.ok(skid.light[0] < 2.6 && skid.light[1] <= 0 && skid.light[2] <= 0, JSON.stringify(skid))
  assert.ok(skid.hard[0] > 2.6 && skid.hard[1] > 0 && skid.hard[2] > 0, JSON.stringify(skid))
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
  const parked = () => page.evaluate(() => clod.game.town.parked.every(t =>
    t.colliders.every(c => Math.abs(c.friction() - (t.spec.friction ?? 0.6)) < 1e-4) &&
    !t.spec.axles.braking && !t.spec.axles.backing))
  assert.ok(await parked())
  await tap('c')
  assert.equal(await page.evaluate(() => clod.game.state.fling.foot.drive.car?.name), 'Family hatchback')
  await keyboard.down('Space')
  await step(5)
  assert.ok(!(await parked()))
  await page.evaluate(() => clod.game.toMenu())
  await keyboard.up('Space')
  assert.ok(await parked())
  // The orbiting receipt must keep the occupant in the moving seat.
  for (const key of ['e', 'r']) {
    await start('clear')
    const car = await page.evaluateHandle(() => {
      const { game: g } = clod
      g.state.fling.claim.feat('Test fare', 150)
      g.state.fling.foot.drive.car.body.setLinvel({ x: 0, y: 0, z: -6 }, true)
      return g.state.fling.foot.drive.car
    })
    await tap(key)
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
