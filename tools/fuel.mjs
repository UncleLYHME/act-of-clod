// node tools/fuel.mjs [60] — use the real ignition, pedals, doors and flatbed.
import assert from 'node:assert/strict'
import { open, painted } from './browser.mjs'

const hz = Number(process.argv[2] ?? 60)
const { browser, page, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const shot = async name => {
    if (!process.env.OUT) return
    await page.evaluate(() => clod.step(0))
    await painted(page)
    await page.screenshot({ path: process.env.OUT + '/fuel-' + name + '.png' })
  }
  await page.evaluate(hz => {
    const { game: g, input, step } = clod
    const wait = (s = 1 / hz) => step(Math.round(s * hz), 1 / hz, false)
    const tap = key => { input.press(key); input.release(key); wait() }
    const need = (ok, why) => { if (!ok) throw Error(why) }
    const quiet = () => {
      const { traffic, streets } = g.town.life
      for (const d of traffic.drivers) d.car.leave()
      traffic.most = 0
      streets.tick = Infinity
      for (const { actor } of streets.people) actor.leave()
    }
    bot.clean()
    g.play('roam')
    quiet()
    wait(.25)
    const drive = g.state.fling.foot.drive
    tap('KeyE')
    bot.transfer(true)
    const car = drive.car, tank = car.spec.axles.tank
    need(tank && tank.litres > 0, 'the parked family hatchback has no fuel')
    const fleet = g.town.parked
    need(fleet.some(t => t.spec.motor?.electric) && fleet.every(t => !!t.spec.axles.tank === !t.spec.motor?.electric), 'wrong power source')
    const other = fleet.find(t => t !== car && t.spec.axles.tank)
    const start = tank.initial, before = tank.litres, untouched = other.spec.axles.tank.litres
    input.press('KeyW')
    wait(.7)
    need(tank.litres < before && other.spec.axles.tank.litres === untouched, 'driving drained the wrong tank')
    tank.litres = .005
    const speed = () => Math.hypot(car.body.linvel().x, car.body.linvel().z)
    const v = speed()
    wait(.2)
    need(tank.empty && tank.litres === 0 && drive.engine === undefined && !drive.revs, 'engine kept running')
    need(speed() > v * .65 && speed() < v && drive.car === car && drive.pedals === 'brake', 'did not coast on empty')
    need(document.querySelector('.dials [role=meter]')?.getAttribute('aria-valuenow') === '0', 'gauge not empty')
    input.release('KeyW')
    const rolling = speed()
    input.stick.y = -.1
    wait(.13)
    input.stick.y = 0
    const drop = rolling - speed()
    need(drop > .25 && drop < 1.2, 'light reverse pedal lost brake control ' + drop)
    input.press('KeyS')
    wait(.16)
    need(drive.gear === 'Brake' && car.spec.axles.braking && speed() < v * .72, 'reverse did not brake an empty car')
    input.release('KeyS')
    input.press('Space')
    wait(.65)
    input.release('Space')
    need(speed() < .2 && g.guide.recovery.offer === car, 'no brakes or no tow on empty')
    for (const key of ['KeyW', 'KeyS']) {
      input.press(key)
      wait(.4)
      input.release(key)
      need(speed() < .2, 'empty car had drive power ' + key)
    }
    window.testFuel = { g, input, wait, tap, need, car, tank, start, speed, drive }
  }, hz)
  await shot('empty')
  await page.evaluate(() => {
    const { g, tap, need, car, tank, drive, wait } = testFuel
    tap('KeyE')
    bot.transfer(false)
    wait(.3)
    need(!drive.car && tank.empty && g.guide.recovery.offer === car, 'empty car lost after stepping out')
    // A blocked driver's exit can put us beside the passenger door.
    const seat = drive.nearSeat
    tap('KeyE')
    bot.transfer(true)
    wait(.3)
    need(drive.car === car && drive.seatIndex === seat && tank.empty && !drive.engine, 'boarding refilled tank or changed seats')
    if (seat) {
      need(!g.guide.requestTow(car), 'passenger ordered a tow')
      tap('Digit1')
      wait(1.1)
    }
    need(!drive.passenger && g.guide.requestTow(car), 'tow refused')
    wait(10)
    need(drive.car === car && !tank.empty && tank.low === false && tank.litres < tank.capacity / 2, 'no emergency fuel at repairs')
  })
  await shot('reserve')
  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    const { g, input, wait, tap, need, car, tank, start } = testFuel
    const { THREE: T } = clod
    g.play('roam')
    wait(.25)
    need(tank.litres === start && g.town.parked.includes(car), 'town reset did not restore tank')
    const taxi = g.town.districts.taxi, cab = g.town.parked.find(c => c.spec.axles.meter)
    const door = taxi.destinationFor(null, cab.home.p).clone()
    g.stroll(door, -Math.PI / 2, false, () => {})
    wait(.5)
    tap('KeyE')
    bot.transfer(true)
    const bay = taxi.current
    cab.body.setTranslation({ x: bay.x, y: .73, z: bay.z }, true)
    cab.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), bay.yaw), true)
    cab.spec.axles.tank.litres = 1
    input.use('touch')
    input.press('Space')
    wait(.5)
    need(document.querySelector('.tally').textContent.includes('Honk to pick up'), 'low fuel hid taxi prompt')
    const dials = document.querySelector('.dials')
    const exit = [...document.querySelectorAll('.thumb')].find(b => b.checkVisibility() && b.textContent === 'Exit')
    need(exit && dials.querySelector('b').textContent === 'Brake' && dials.querySelector('.fuel.low').checkVisibility() &&
      dials.getBoundingClientRect().right < exit.getBoundingClientRect().left, 'fuel gauge vs touch exit')
  })
  await shot('phone')
  assert.deepEqual(errors, [])
  console.log('PASS at ' + hz + ' Hz. Tank, empty coast, brake, exit, re-entry, tow, reserve.')
} finally {
  await browser.close()
}
