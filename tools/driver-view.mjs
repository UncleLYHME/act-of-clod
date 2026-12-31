// Check the driver's actual sightline and grip, including the frames that
// cut out to a rear check, a door swing or a wreck. Test both cockpits.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 960, height: 540 })
const step = (n = 1) => page.evaluate(n => clod.step(n, 1 / 60, false), n)
const tap = async key => { await page.keyboard.press(key); await step() }
const active = () => page.evaluate(() => clod.game.rig.driverView.active)
async function board(van, rain = false) {
  await page.evaluate(({ van, rain }) => {
    const { game: g, step, THREE: T } = clod
    bot.clean()
    g.setting({ mode: 'roam', weather: rain ? 'rain' : 'clear', time: rain ? 'night' : 'day' })
    g.play('roam')
    const traffic = g.town.life.traffic
    traffic.most = 0
    for (const d of traffic.drivers) d.car.leave()
    if (van) {
      const { home } = g.town.parked.find(c => c.spec.axles.truck)
      const at = new T.Vector3(-1.68, 0, .72).applyQuaternion(home.q).add(home.p)
      const dir = new T.Vector3(1, 0, 0).applyQuaternion(home.q)
      g.stroll(at, Math.atan2(dir.x, -dir.z), false, () => {})
    }
    step(14, 1 / 60, false)
  }, { van, rain })
  await tap('v')
  await tap('e')
  await tap('e')
  await tap('v')
  await page.evaluate(() => bot.transfer(true))
  await step(40)
  assert.equal(await page.evaluate(() => clod.game.state.fling.foot.drive.car.spec.axles.truck), van)
  assert.ok(!await active(), 'a tap before sitting down changed the view')
  await page.keyboard.down('v')
  await step(6)
  await page.keyboard.up('v')
  assert.ok(await active(), 'holding V must switch only once')
}

try {
  const prompts = () => page.locator('.hud .keys kbd').allTextContents()
  await board(false)
  assert.deepEqual(await prompts(), ['W S', 'A D', 'B', 'V', 'Hold E', '?'])
  await page.keyboard.down('w')
  await step(95)
  await page.keyboard.up('w')
  assert.deepEqual(await prompts(), ['Space', 'V', 'M'])
  await page.keyboard.down('Space')
  await step(200)
  await page.keyboard.up('Space')
  assert.deepEqual(await prompts(), ['B', 'Hold E', 'M', '?'], 'no driving lesson at a red light')

  for (const van of [false, true]) for (const hz of [30, 60, 120]) {
    await board(van, hz === 60)
    assert.deepEqual(await prompts(), ['B', 'Hold E', 'M', '?'], 'no driving lesson on a second trip')
    const measured = await page.evaluate(hz => {
      const { game: g, camera, step, input, THREE: T } = clod
      const { drive } = g.state.fling.foot, { car } = drive
      const { chassis } = car.spec.axles, { dashboard } = g.town.site.cabins.rigs.get(car)
      const { spokes, instruments } = dashboard, v = new T.Vector3(), w = new T.Vector3()
      const seat = chassis.worldToLocal(camera.position.clone())
      const read = dial => (2.29 - dial.rotation.z) / 4.58
      let drift = 0, slip = 0, speed = 0, turned = 0, angle = 0, frames = 0
      for (const [key, seconds] of [['KeyA', .43], ['KeyD', .47], ['KeyW', .65], ['Space', .63], ['KeyS', .45], ['Space', .55]]) {
        input.press(key)
        for (let i = 0; i < Math.round(hz * seconds); i++) {
          step(1, 1 / hz, false)
          frames++
          if (!g.rig.driverView.active || !g.doll.root.visible || g.doll.head.group.layers.test(camera.layers)) throw Error('head in the way or camera dropped')
          drift = Math.max(drift, chassis.worldToLocal(v.copy(camera.position)).distanceTo(seat))
          const view = camera.getWorldDirection(v)
          const yaw = Math.atan2(view.x, -view.z)
          if (Math.cos(yaw - g.guide.heading) < .99999) throw Error('map heading disagrees with sightline')
          const forward = w.set(0, 0, 1).transformDirection(chassis.matrixWorld)
          if (forward.dot(view) < .93) throw Error('lost the road')
          angle = Math.max(angle, Math.abs(chassis.rotation.x))
          spokes.updateWorldMatrix(true, false)
          for (const side of [-1, 1]) {
            const hand = g.doll.hands[side > 0 ? 'L' : 'R']
            if (!hand.visible || !hand.layers.test(camera.layers)) throw Error('lost a hand')
            const rim = w.set(.125 * side, 0, 0).applyMatrix4(spokes.matrixWorld)
            slip = Math.max(slip, hand.getWorldPosition(v).distanceTo(rim))
          }
          turned = Math.max(turned, Math.abs(spokes.rotation.z))
          speed = Math.max(speed, g.guide.speed)
          if (!instruments.group.visible || Math.abs(100 * read(instruments.speed) - g.guide.speed) > .51) throw Error('speedometer')
          if (Math.abs(8 * read(instruments.revs) - (.84 + 6.24 * drive.revs)) > .001) throw Error('tachometer')
        }
        input.release(key)
      }
      return { drift, slip, turned, speed, angle, frames }
    }, hz)
    const label = (van ? 'van' : 'car') + ' ' + hz
    console.log(label, measured)
    assert.ok(measured.drift < .00001 && measured.slip < .00001, label + ' follow the suspension')
    assert.ok(measured.speed > 10 && measured.turned > .9 && measured.angle > .01, label + ' reach full lock and pitch under braking')
    await tap('c')
    await page.evaluate(() => bot.transfer(false))
    assert.ok(!await active())
    assert.ok(await page.evaluate(() => clod.game.doll.head.group.layers.test(clod.camera.layers) && clod.game.doll.grasp.visible))
  }

  await board(false)
  const pose = () => page.evaluate(() => {
    const { camera, game: g } = clod
    return [camera.position.toArray(), camera.quaternion.toArray(), camera.fov, g.doll.opacity]
  })
  const heading = () => page.evaluate(() => clod.game.guide.heading)
  const ahead = await heading()
  await page.keyboard.down('l')
  await step(29)
  await page.keyboard.up('l')
  assert.ok(Math.sin(await heading() - ahead) > .82)
  const clock = () => page.evaluate(() => clod.game.t)
  for (const key of ['/', 'Shift+Slash']) {
    const before = await pose(), time = await clock()
    await tap(key)
    assert.ok(await page.locator('.controls .uses').isVisible(), key + ' opens the control sheet')
    await tap('v')
    await tap('h')
    await step(95)
    assert.deepEqual(await pose(), before, 'camera moved while reading controls')
    assert.equal(await clock(), time, 'game clock ran while reading controls')
    await tap('Escape')
    assert.ok(await active() && await clock() > time && !await page.locator('.controls').count())
  }
  for (const key of ['p', 'm']) {
    const before = await pose()
    await tap(key)
    await step(95)
    assert.deepEqual(await pose(), before, 'no orbit through the roof while paused')
    await tap(key)
    await step(3)
    assert.ok(await active())
  }
  await step(110)
  assert.ok(Math.cos(await heading() - ahead) > .999, 'recentre after a glance')
  await page.keyboard.down('Shift')
  await step(4)
  assert.ok(!await active())
  assert.equal((await pose())[3], 1, 'the driver must still be there in the rear check')
  await page.keyboard.up('Shift')
  await step()
  assert.ok(await active())
  await tap('v')
  assert.ok(!await active())
  assert.ok(await page.evaluate(() => clod.camera.position.distanceTo(clod.game.walker.pos) > 2))
  await tap('v')
  await tap('r')
  await page.evaluate(() => bot.confirm('restart'))
  await step(8)
  assert.ok(!await active(), 'restart should leave the cab')

  for (const truck of [false, true]) {
    await board(truck, true)
    for (const [width, height] of [[360, 872], [320, 568], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
      const [dial, hub, mirror] = await page.evaluate(() => {
        const { game: g, step, THREE: T, camera } = clod
        step(2)
        const { car } = g.state.fling.foot.drive
        const { dashboard } = g.town.site.cabins.rigs.get(car)
        return [dashboard.instruments.speed, dashboard.button, g.rig.driverView.mirrors.housing].map(part => {
          const p = part.getWorldPosition(new T.Vector3()).project(camera)
          return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2]
        })
      })
      assert.ok((await pose())[2] > 90 && dial[0] > 35 && dial[0] < hub[0] && hub[0] < width - 30,
        'lost the speedometer or steering wheel ' + JSON.stringify({ width, truck, dial, hub }))
      assert.ok(mirror[1] < height * .29 && dial[1] > height * .6, 'no road between the mirror and dash')
    }
  }
  await page.evaluate(() => {
    const { game: g, THREE: T, step } = clod, car = g.state.fling.foot.drive.car
    car.body.setTranslation(car.home.p.clone().add(new T.Vector3(0, .6, 0)), true)
    car.body.setRotation(car.home.q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI)), true)
    step(8, 1 / 60, false)
  })
  assert.ok(!await active(), 'a rollover must restore an upright view')
  assert.ok(await page.evaluate(() => clod.game.state.fling.foot.drive.car?.spec.axles.truck &&
    !clod.game.walker.body.isEnabled() && clod.game.doll.root.visible), 'changing view ejected the driver')
  assert.deepEqual(errors, [])
  console.log('PASS both cabs, glance, pause, map, rear check, exit, reset and rollover')
} finally {
  await browser.close()
}
