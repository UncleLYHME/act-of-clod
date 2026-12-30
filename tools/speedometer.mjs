// Switch units at the kerb and at speed. Compare the physical needle with the HUD,
// then start a new page from the same save and file a speed dare.
import assert from 'node:assert/strict'
import { open, painted, ready } from './browser.mjs'

const query = '?manual&q=low&blank'
const { page, browser, errors } = await open(query, { width: 1000, height: 610 })
const step = (n = 1, draw = false) => page.evaluate(([n, draw]) => clod.step(n, 1 / 60, draw), [n, draw])
const tap = async code => { await page.keyboard.press(code); await step(2) }
const button = name => page.getByRole('button', { name, exact: true })
const dials = page.locator('.dials')
const shot = async name => {
  if (!process.env.OUT) return
  await painted(page)
  await step(1, true)
  await page.screenshot({ path: process.env.OUT + '/units-' + name + '.png' })
}
async function units(from, to) {
  const seated = await dials.isVisible()
  await tap('p')
  assert.match(await page.locator('.lcd').innerText(), seated ? /At the wheel/ : /Held on foot/)
  assert.ok(await dials.isHidden(), 'dials behind the pause phone')
  await page.locator('[data-digit="4"]').click()
  await button('More').click()
  const group = page.getByRole('group', { name: 'Speed' })
  const pressed = () => group.locator('[aria-pressed=true]').allTextContents()
  assert.deepEqual(await pressed(), [from])
  await group.getByRole('button', { name: to, exact: true }).click()
  assert.deepEqual(await pressed(), [to])
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('act-of-clod.v1')).settings.mph), to === 'mph')
  await shot('preferences-' + (to === 'mph' ? 'imperial' : 'metric'))
  await button('Back').click()
  await button('Done').click()
  await page.locator('[data-digit="1"]').click()
  await step(3)
}
async function compare(unit) {
  assert.ok(await dials.isVisible())
  const values = await page.evaluate(() => {
    const { game: g } = clod, { car } = g.state.fling.foot.drive
    const dial = g.town.site.cabins.rigs.get(car).dashboard.instruments.speed
    const { x, z } = g.walker.vel
    return { needle: (2.29 - dial.rotation.z) * 100 / 4.58, route: g.guide.speed, kph: Math.hypot(x, z) * 3.6 }
  })
  const number = values.kph / (unit === 'mph' ? 1.609344 : 1)
  assert.ok(number > 4, 'read a moving car')
  assert.equal(await dials.locator('small').innerText(), unit)
  assert.equal(Number(await dials.locator('strong').innerText()), Math.round(number))
  assert.equal(values.route, Math.round(values.kph))
  assert.ok(Math.abs(values.needle - number) < .001, JSON.stringify({ number, unit, ...values }))
}
try {
  await painted(page)
  page.setDefaultTimeout(7000)
  await page.evaluate(() => {
    bot.clean()
    const { game } = clod
    game.play('roam')
    game.town.life.traffic.most = 0
    for (const driver of game.town.life.traffic.drivers) driver.car.leave()
  })
  await step(20)
  const name = page.locator('.tally')
  assert.match(await name.innerText(), /Family hatchback.*79\s+km\/h/)
  assert.ok(await dials.isHidden())
  await units('km/h', 'mph')
  assert.match(await name.innerText(), /Family hatchback.*49\s+mph/)
  assert.ok(await dials.isHidden())
  await page.keyboard.down('e')
  await step(260)
  await page.keyboard.up('e')
  await tap('v')
  await page.keyboard.down('w')
  await step(45)
  await page.keyboard.up('w')
  await compare('mph')
  await shot('mph')
  await units('mph', 'km/h')
  await compare('km/h')
  await shot('metric')
  await units('km/h', 'mph')
  await compare('mph')

  await ready(page, query, errors)
  assert.ok(await page.evaluate(() => clod.save.settings.mph))
  await page.evaluate(() => {
    const { game, save, step } = clod
    game.play('single')
    save.dares = [{ what: 'speed', n: 100 }]
    step(2, 1 / 60, false)
  })
  assert.match(await page.locator('.dares').innerText(), /Hit something at 62 mph/)
  await page.evaluate(() => {
    bot.fling()
    bot.last.claim.hardest = 30
    clod.step(2, 1 / 60, false)
  })
  assert.match(await page.locator('.dares .met').innerText(), /62\/62/)
  await tap('Enter')
  await step(24)
  assert.match(await page.locator('.form dl').innerText(), /67\s+mph/)
  assert.match(await page.locator('.form').innerText(), /Dare: Hit something at 62 mph/)
  assert.ok(await dials.isHidden())
  assert.deepEqual(errors, [])
  console.log('PASS parked car, both units at speed, cockpit needle, route thresholds, save, reload, dare and payout')
} finally { await browser.close() }
