// Buy a real kit, take two runs down the east side of the ring road,
// interrupt a burst, use the last drop and pay for a fresh bottle.
import assert from 'node:assert/strict'
import { visitCustoms } from './visit-customs.mjs'
import { CUSTOMS } from '../src/world/layout.ts'
import { BOTTLE, refillPrice } from '../src/rules/nitrous.ts'

const hz = Number(process.argv[2] ?? 60)
await visitCustoms(hz, async ({ page, shot, size, tap, key, tick }) => {
  const shop = '.work-order'
  const part = name => tap('[data-part=' + name + ']')
  const tab = () => tap('[data-tab=boost]')
  const pay = () => tap(shop + ' .main')
  const keys = page.keyboard
  const more = seconds => page.evaluate(s => bay.wait(s), seconds)
  const supply = () => page.evaluate(() => bay.a.nitrous.charge)
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('act-of-clod.v1')).tuning[bay.vehicle.id].charge)
  const cash = () => page.evaluate(() => bay.funds().cash)
  const ready = async () => { await page.evaluate(() => bay.straight()); await tick() }
  const back = async () => {
    await page.evaluate(({ x, z }) => {
      bay.park(bay.car, x, z, 0)
      bay.wait(.41)
      bay.need(bay.drive.canTune, 'no workshop on return')
    }, CUSTOMS)
    await key('q')
    await tab()
  }
  const stock = await page.evaluate(() => {
    const { need, visit, g, input, wait, park } = bay
    visit()
    const { car, a, drive, vehicle } = bay
    bay.funds().cash = 4000
    const start = car.body.translation()
    bay.straight = () => { park(car, 83.14, -120, 0); wait(.41) }
    need(!a.nitrous && !drive.canBoost && !g.moment.boost && document.querySelector('.nitrous').hidden,
      'the factory hatch has a bottle')
    input.press('KeyN')
    wait(.33)
    input.release('KeyN')
    need(g.walker.vel.length() < .1, 'boost drove the stock hatch')
    bay.straight()
    input.press('KeyW')
    wait(1)
    const pull = g.walker.vel.length()
    wait(1.7)
    const top = g.walker.vel.length()
    input.release('KeyW')
    park(car, start.x, start.z, 0)
    wait(.5)
    return { pull, top, id: vehicle.id }
  })
  await size(1080, 670)
  await key('q')
  await tab()
  await part('nitrous')
  await shot('nitrous-preview')
  await page.evaluate(() => {
    const { vehicle, a, need } = bay
    need(!a.nitrous && vehicle.bottle.visible && a.covers[1].angle > 1.3 && !a.covers[0].angle,
      'bought while browsing or boot stayed shut')
  })
  await key('Escape')
  assert.equal(await cash(), 4000)
  await page.evaluate(() => bay.need(!bay.vehicle.bottle.visible && !bay.a.covers[1].angle && !bay.a.nitrous, 'cancel leaked'))
  await key('q')
  await tab()
  await part('nitrous')
  await pay()
  await pay()
  assert.equal(await cash(), 3100)
  assert.equal(await saved(), BOTTLE)
  await ready()
  await keys.down('n')
  await more(1)
  const pull = await page.evaluate(() => bay.g.walker.vel.length())
  assert.ok(pull > stock.pull * 1.5)
  await more(1.7)
  const top = await page.evaluate(() => {
    const { need, a, car, g, drive, town } = bay
    need(drive.boosting && g.nitrous.jet.parent === a.chassis && a.nitrous.charge < 3, 'no boost or jet')
    const dial = town.site.cabins.rigs.get(car).dashboard.instruments
    const kph = g.walker.vel.length() * 3.6
    need(Math.abs((2.29 - dial.speed.rotation.z) * 160 / 4.58 - kph) < .05, 'wrong instrument scale at ' + kph)
    need(Math.round(kph) === +document.querySelector('.dials strong').textContent, 'wrong HUD units')
    need(car.spec.motor.top < g.walker.vel.length() && a.tank.litres < 24, 'boost replaced the motor or ran without petrol')
    return g.walker.vel.length()
  })
  assert.ok(top > stock.top * 1.26)
  await shot('nitrous-running')
  await key('v')
  await shot('nitrous-cabin')
  await key('v')
  // Keep N down through a pause. The held button must not keep pumping.
  await key('p')
  const partial = await supply()
  assert.equal(await saved(), partial)
  await more(.42)
  assert.equal(await supply(), partial)
  await keys.up('n')
  await tap('[data-digit="1"]')
  await more(.18)
  assert.equal(await supply(), partial)
  await page.evaluate(() => bay.need(!bay.g.nitrous.jet?.parent, 'jet survived pause'))

  await back()
  assert.equal(await page.locator('[data-part=refill] span').textContent(), '$' + refillPrice(partial))
  await part('refill')
  await shot('nitrous-refill')
  await pay()
  await key('Escape')
  await key('Escape')
  assert.equal(await cash(), 3100)
  assert.equal(await supply(), partial)
  await ready()
  await keys.down('n')
  await more(partial + .27)
  await keys.up('n')
  await tick()
  assert.equal(await supply(), 0)
  assert.equal(await saved(), 0)
  await page.evaluate(() => {
    const { a, g, need, drive } = bay
    need(!drive.canBoost && !drive.boosting && !g.nitrous.jet?.parent && !a.tank.empty &&
      document.querySelector('.nitrous.empty')?.checkVisibility(), 'depletion did not end boost')
  })
  await shot('nitrous-empty')
  await back()
  await part('stock')
  await pay()
  await pay()
  assert.equal(await page.locator('.nitrous').isVisible(), false)
  await key('q')
  await tab()
  await part('nitrous')
  await pay()
  await pay()
  assert.equal(await supply(), 0, 'free refit refilled an empty bottle')
  assert.equal(await cash(), 3100)
  await key('q')
  await tab()
  await part('refill')
  await pay()
  await pay()
  assert.equal(await supply(), BOTTLE)
  assert.equal(await cash(), 3100 - refillPrice(0))
  await ready()
  await keys.down('n')
  await more(.625)
  const left = await supply()
  assert.ok(left < BOTTLE - .5 && left > BOTTLE - .74)
  // Deliberately reload in the middle of a burst.
  await page.reload({ timeout: 30000 })
  await page.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 240000 })
  await keys.up('n')
  const persisted = await page.evaluate(id => {
    const { game: g } = clod
    return g.town.parked.find(c => g.customs.get(c)?.id === id)?.spec.axles.nitrous?.charge
  }, stock.id)
  assert.equal(persisted, left)
  console.log('PASS nitrous purchase, driving, cancel, depletion, paid refill and mid-burst reload at', hz, 'Hz',
    [stock.pull, pull, stock.top, top].map(v => Math.round(v * 3.6)))
})
