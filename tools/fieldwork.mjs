// The same browser career in two tabs. One signs off the last room and
// the other revisits it, then restarts with a pin and with a route.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

const browser = await launch(), errors = [], out = process.env.OUT
try {
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true })
  const a = await context.newPage(), b = await context.newPage()
  for (const page of [a, b]) {
    page.on('pageerror', e => errors.push(e.message))
    page.setDefaultTimeout(12000)
  }
  const shot = async (page, name) => {
    if (out) await page.screenshot({ path: out + '/' + name + '.png' })
  }
  await ready(a, '?manual&q=low', errors)
  const capacity = await a.evaluate(() => {
    bot.clean()
    const { game, save } = clod
    const all = game.guide.addresses, hotel = all.find(a => a.name === 'Hotel Precarious')
    // Only the hotel lobby is left. Go in through the front door for real.
    save.visits = all.map(a => a.building.spec.name)
    save.inspections = all.flatMap(a => a.floors.flatMap(f =>
      f.rooms.filter(r => a !== hotel || !r.through || !r.front).map(r => a.building.spec.name + '#' + r.number)))
    game.setting(save.setup)
    return game.guide.inspections.total
  })
  assert.equal(capacity, 924)
  await ready(b, '?manual&q=low&blank', errors)
  assert.equal(await b.evaluate(() => clod.game.guide.inspections.count), capacity - 1)

  const visit = async page => page.evaluate(() => {
    const { game: g, step, input, save, THREE } = clod
    g.town.life.wild = false
    g.play('single')
    step(4, 1 / 60, false)
    const b = g.guide.addresses.find(a => a.name === 'Hotel Precarious').building
    const x = b.local(b.shell.doors.find(d => d.outside).thing.home.p).x
    g.stroll(new THREE.Vector3(...b.to(x, 0.78, 1)), -b.spec.ry, false, () => {})
    step(4, 1 / 60, false)
    input.press('KeyW')
    for (let n = 0; n < 130 && b.local(g.walker.pos).z > -1.55; n++) step(1, 1 / 60, false)
    input.release('KeyW')
    step(18)
    const f = g.state.fling
    return [g.guide.inspections.count, f.advance, save.lifetime, document.querySelector('.street > span').textContent]
  })
  await a.bringToFront()
  await a.touchscreen.tap(130, 100)
  assert.deepEqual(await visit(a), [capacity, 10000, 10000, '✓ Town +$10,000'])
  await shot(a, 'town')
  await b.bringToFront()
  await b.waitForFunction(n => clod.game.guide.inspections.count === n, capacity)
  assert.deepEqual((await visit(b)).slice(0, 3), [capacity, 0, 10000])
  console.log('Last room across two tabs, paid once')
  await b.close()
  await a.bringToFront()
  const tick = (n = 3) => a.evaluate(n => clod.step(n), n)
  const tap = async k => { await a.keyboard.press(k); await tick() }
  await a.evaluate(() => {
    const { game: g } = clod
    g.toMenu()
    g.play('roam')
    const hotel = g.guide.addresses.find(a => a.name === 'Hotel Precarious')
    g.guide.pin(hotel, hotel.floors[2].rooms.find(r => r.number === 208))
  })
  await tick()
  const position = () => a.evaluate(() => {
    const { game: g } = clod
    return [g.mode.id, g.state.kind, g.guide.target?.name, g.guide.room?.number, g.guide.trial?.index, g.guide.trial?.elapsed]
  })
  const pinned = ['roam', 'flight', 'Hotel Precarious', 208, undefined, undefined]
  assert.deepEqual(await position(), pinned)
  await tap('c')
  await a.evaluate(() => bot.transfer(true))
  assert.ok(await a.evaluate(() => !!clod.game.state.fling.foot.drive.car))
  await tap('r')
  await a.evaluate(() => bot.confirm('restart'))
  await tick()
  assert.deepEqual(await position(), pinned)
  assert.ok(await a.evaluate(() => !clod.game.state.fling.foot.drive.car))
  await a.evaluate(() => {
    const g = clod.game.guide
    g.start(g.courses.find(c => c.route.id === 'hotel'))
    g.arrive(clod.game.state.fling)
  })
  await tick(30)
  assert.equal((await position())[4], 1)
  await tap('p')
  const restart = a.locator('[data-digit="2"]')
  assert.match(await restart.innerText(), /Restart free roam/)
  await a.locator('.phone').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
  await shot(a, 'restart')
  await restart.click()
  await a.evaluate(() => bot.confirm('restart'))
  await tick()
  assert.deepEqual(await position(), ['roam', 'flight', 'Hotel Precarious', 5, 0, 0])
  await tap('Enter')
  await a.evaluate(() => bot.confirm('sling'))
  await tick()
  assert.deepEqual((await position()).slice(0, 2), ['single', 'aim'])
  assert.deepEqual(errors, [])
  console.log('Confirmed R restores pin from car, pause restarts route, confirmed Enter returns to sling')
} finally { await browser.close() }
