// Map symbols, list buttons, and the physical approaches should agree.
// Keep each place independent of the bell and the 24 address stamps.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

const browser = await launch(), errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 720 }, hasTouch: true })
  page.setDefaultTimeout(3800)
  await ready(page, '?manual&q=low&blank', errors)
  const step = (n = 2) => page.evaluate(n => clod.step(n, 1 / 60, false), n)
  const key = async code => { await page.keyboard.press(code); await step() }
  const choose = async name => {
    await page.getByRole('button', { name, exact: typeof name === 'string' }).tap()
    await step()
  }
  const here = () => page.evaluate(() => clod.game.guide.target?.name)
  const point = async (u, v) => {
    const [x, y] = await page.locator('.fold canvas').evaluate((c, [u, v]) => {
      const b = c.getBoundingClientRect()
      return [b.left + b.width * u, b.top + b.height * v]
    }, [u, v])
    await page.touchscreen.tap(x, y)
    await step()
  }
  const names = await page.evaluate(() => {
    bot.clean()
    const { game: g, step } = clod
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    step(18, 1 / 60, true)
    return g.guide.places.map(p => p.name)
  })
  await key('m')
  assert.equal(await page.locator('.directory li').count(), 25)
  // The front wing of Town Hall is west of the clock.
  await point(.34, .065)
  assert.equal(await here(), await page.evaluate(() => clod.game.guide.addresses[0].name))
  await key('m')
  await choose('Places')
  assert.deepEqual(await page.locator('.directory button span').allTextContents(), names)
  const symbol = async (x, z) => point(.5 + x / 288, .5 + (z + 20) / 454)
  await symbol(-105, -18)
  assert.equal(await here(), 'Stunt strip')
  await key('m')
  await symbol(105, -19)
  assert.equal(await here(), 'Splash & Dash')
  await key('m')
  await symbol(33, 90)
  assert.equal(await here(), 'Garden Halt')
  await key('m')
  await symbol(0, 159)
  assert.equal(await here(), 'Skywheel')
  await key('m')
  assert.equal(await page.locator('.directory [aria-pressed=true] span').innerText(), 'Skywheel')
  await choose('Addresses')
  await choose('Places')
  await page.setViewportSize({ width: 320, height: 568 })
  await step()
  await symbol(31, 132)
  assert.equal(await here(), 'Tin Can Alley')
  await key('m')
  await choose(/^Breakwater Light/)
  assert.equal(await here(), 'Breakwater Light')
  await key('m')
  await choose('Clear pin')
  assert.equal(await here(), undefined)
  await key('m')
  await choose('Places')
  await page.getByRole('button', { name: /^Clock tower/ }).focus()
  await key('ArrowDown')
  assert.ok(await page.locator('.byline').innerText().then(t => t.includes('inflatable')))
  await key('Enter')
  assert.equal(await here(), 'Bouncy castle')
  await page.setViewportSize({ width: 1024, height: 720 })
  const result = await page.evaluate(() => {
    const { game: g, step, save, THREE, input } = clod
    const { guide: a, town, walker } = g, wait = n => step(n, 1 / 60, false)
    const need = (ok, why) => {
      if (!ok) throw Error(why + JSON.stringify({ p: walker.pos, on: walker.floor?.name,
        target: a.target?.name, elevation: a.tower?.stage, message: a.progress }))
    }
    const ferry = a.places.find(p => p.symbol === 'ferry')
    const train = a.places.find(p => p.symbol === 'train')
    const sky = a.places.find(p => p.symbol === 'wheel')
    const arrive = (place, p) => {
      g.stroll(new THREE.Vector3(p.x, p.y - .77, p.z), 0, false, () => {})
      a.pin(place)
      wait(35)
      need(walker.grounded && !a.target && a.metres(place) < 3, place.name)
      if (place === train) need(walker.floor?.name === 'Garden Halt', 'not on the platform')
      if (place === ferry) need(a.door(place) === p, 'wrong bank')
    }
    for (const p of a.places) if (p !== a.lookout) arrive(p, p.front)
    arrive(ferry, ferry.other)
    for (const symbol of ['ramp', 'wash']) {
      const spot = a.places.find(p => p.symbol === symbol), { x, z } = spot.front
      g.stroll(new THREE.Vector3(x, .12, z), -Math.PI / 2, false, () => {})
      wait(45)
      input.press('KeyC')
      input.release('KeyC')
      wait(1)
      bot.transfer(true)
      wait(24)
      a.pin(spot)
      wait(2)
      need(g.state.fling.foot.drive.car && !a.target, 'driver still pinned ' + symbol)
      a.pin(sky)
      wait(2)
      need(a.target === sky, 'wrong stop cleared')
      input.press('KeyC')
      input.release('KeyC')
      wait(1)
      bot.transfer(false)
    }
    need(!a.count && !save.visits.length, 'paid a field visit')
    const base = town.tower.blocks[0]
    a.pin(sky)
    base.loosen()
    base.spec.onKnock(base)
    wait(45)
    need(!town.tower.standing && a.target === sky, 'tower cleared an unrelated place')
    town.wheel.first.body.loosen()
    wait(5)
    need(!a.target && !a.available(sky), 'broken wheel still pinned')
    a.pin(ferry)
    town.harbour.ferry.boat.loosen()
    wait(4)
    need(!a.target && !a.available(ferry), 'broken ferry still pinned')
    a.pin(train)
    town.railway.coach.body.loosen()
    wait(5)
    need(!a.target && !a.available(train), 'broken railway still pinned')
    return { places: a.places.length, stamps: a.count }
  })
  await key('m')
  assert.ok(await page.getByRole('button', { name: /^Harbour ferry/ }).isDisabled())
  assert.ok(await page.getByRole('button', { name: /^Garden Halt/ }).isDisabled())
  assert.ok(await page.getByRole('button', { name: /^Skywheel/ }).isDisabled())
  assert.ok(await page.getByRole('button', { name: /^Clock tower/ }).isDisabled())
  await choose(/^Fish market/)
  assert.equal(await here(), 'Fish market')
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
