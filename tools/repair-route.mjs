// Select the workshop with the map controls, then turn off Backlash
// Lane and brake for the blue posts using just the compass and pedals.
import assert from 'node:assert/strict'
import { launch, painted, ready } from './browser.mjs'
import { REPAIRS, YARD } from '../src/world/layout.ts'

const browser = await launch(), errors = []
try {
  const page = await browser.newPage({ viewport: { width: 864, height: 486 }, hasTouch: true })
  await ready(page, '?manual&q=low&blank', errors)
  page.setDefaultTimeout(5000)
  const step = (n = 2) => page.evaluate(n => clod.step(n, 1 / 60, false), n)
  const key = async k => { await page.keyboard.press(k); await step() }
  const choose = async name => { await page.getByRole('button', { name, exact: typeof name === 'string' }).tap(); await step() }
  const selected = () => page.evaluate(() => {
    const { guide: g } = clod.game
    return [g.target?.symbol, g.driveUp, g.trail?.legs.every(l => l.by === 'drive')]
  })
  const wrench = async (width, centre, height, z) => {
    const [x, y] = await page.locator('.fold canvas').evaluate((canvas, [u, v]) => {
      const b = canvas.getBoundingClientRect()
      return [b.left + (canvas.clientLeft + canvas.clientWidth * u) * b.width / canvas.offsetWidth,
        b.top + (canvas.clientTop + canvas.clientHeight * v) * b.height / canvas.offsetHeight]
    }, [.5 + REPAIRS.x / width, .5 + (z - centre) / height])
    await page.touchscreen.tap(x, y)
    await step()
    assert.deepEqual(await selected(), ['repairs', true, true])
  }
  await page.evaluate(() => {
    bot.clean()
    const { game: g, step } = clod
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    const traffic = g.town.life.traffic
    traffic.most = 0
    for (const d of traffic.drivers) d.car.leave()
    step(14, 1 / 60, true)
  })
  await key('m')
  assert.equal(await page.locator('.repairs-button').count(), 0)
  await painted(page)
  await choose(/22\. Rear End Repairs/)
  assert.equal(await page.evaluate(() => clod.game.guide.target?.building.spec.name), '1 Backlash Lane')
  await key('c')
  await page.evaluate(() => bot.transfer(true))
  assert.equal((await selected())[1], false, 'pin on the shop should still go to the door')
  await key('m')
  await choose('Places')
  const wheel = page.getByRole('button', { name: /^Skywheel/ })
  const distance = await wheel.locator('small').innerText()
  await wheel.tap()
  await step()
  assert.equal(distance, await page.locator('.pin span').innerText())
  assert.equal(await page.evaluate(() => {
    const g = clod.game.guide
    return g.trail.metres > g.metres(g.target) + 50
  }), true, 'drive should include the ring road')
  await key('m')
  await choose('Addresses')
  await wrench(132, -13, 208, REPAIRS.z)
  await key('m')
  await wrench(288, -20, 454, 61)
  await key('m')
  await choose('Clear pin')
  await page.setViewportSize({ width: 320, height: 568 })
  await step()
  // The thumb zone above the pocket map distinguishes a tap from a steer.
  const rect = await page.locator('.street canvas').boundingBox()
  await page.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2)
  await step()
  await choose('Repairs')
  assert.deepEqual(await selected(), ['repairs', true, true])
  await page.setViewportSize({ width: 864, height: 486 })
  const turns = await page.evaluate(({ bay, lane }) => {
    const { game: g, input, step, THREE: T } = clod
    const { guide, walker, town } = g
    const tick = (n = 1) => step(n, 1 / 60, false)
    const need = (ok, why) => { if (!ok) throw Error(why + ' ' + walker.pos.toArray()) }
    const car = g.state.fling.foot.drive.car, { body } = car
    const hits = car.spec.axles.wear, visits = guide.count, stamps = guide.completed
    const checks = []
    for (const [x, z, yaw, limit] of [[-49, lane, Math.PI / 2, 8.8], [-41, 96, Math.PI, 6.65], [-38, 87.75, Math.PI / 2, 6.65]]) {
      body.setTranslation({ x, y: .71, z }, true)
      body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      tick(40)
      if (!checks.length) need(guide.target === guide.garage, 'lost the selected pin')
      else guide.pin(guide.garage)
      need(guide.trail.legs.every(l => l.by === 'drive'), 'got out before the garage')
      let brake = false, peak = 0
      for (let i = 0; i < 600 && !town.lift.busy; ++i) {
        const p = walker.pos, v = walker.vel.length(), aim = guide.trail?.aim ?? bay
        const angle = Math.atan2(aim.x - p.x, aim.z - p.z) - walker.yaw
        input.stick.x = -Math.max(-1, Math.min(1, Math.atan2(Math.sin(angle), Math.cos(angle)) * 3.62))
        if (Math.hypot(bay.x - p.x, bay.z - p.z) < v * v / 43 + .42) brake = true
        input.stick.y = !brake && v < limit ? 1 : 0
        if (brake) input.press('Space')
        peak = Math.max(peak, v)
        tick()
        need(!hits.damaged, 'the route clips the garage')
      }
      input.stick.x = input.stick.y = 0
      input.release('Space')
      need(peak >= limit && town.lift.busy && !guide.target, 'missed the lift')
      tick(304)
      need(!town.lift.busy && !guide.stamped(guide.garage) && guide.count === visits && guide.completed === stamps, 'credited a visit')
      checks.push(Math.round(peak * 3.6))
    }
    guide.start(guide.courses[0])
    return checks
  }, { bay: REPAIRS, lane: YARD })
  await key('m')
  assert.equal(await page.locator('.atlas.on-route').count(), 1)
  assert.equal(await page.locator('.repairs-button').count(), 0)
  assert.deepEqual(errors, [])
  console.log('PASS shop and service pins, touch, timed route, drive-in approaches at km/h', turns)
} finally { await browser.close() }
