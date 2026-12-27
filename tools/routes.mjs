// From Play through the street, all the way to the last door. Keep traffic off
// this particular crossing so neither luck nor a pedestrian detour sets the time.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { ROUTES } from '../src/rules/routes.ts'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 900, height: 510 })
const tick = (n = 2) => page.evaluate(n => clod.step(n, 1 / 60, false), n)
const tap = async key => { await page.keyboard.press(key); await tick() }
const button = name => page.getByRole('button', { name, exact: true }).click({ timeout: 4000 })

async function start(id) {
  await page.evaluate(() => clod.game.toMenu())
  await tick()
  await button('Play')
  await page.locator('[data-choice="roam"]').click()
  await button('Start')
  await tick(10)
  await page.evaluate(() => {
    const { game: g, step, input } = clod, w = g.walker, t = g.town.life.traffic
    t.most = 0
    for (const d of t.drivers) d.car.leave()
    // Face north. From here on, the hands never touch the player or the camera.
    input.look(-g.rig.yaw / (0.0022 * input.sensitivity), 0)
    step(3, 1 / 60, false)
    window.walk = (axis, to) => {
      const sign = Math.sign(to - w.pos[axis])
      if (Math.abs(to - w.pos[axis]) < 0.11) return
      const key = 'Key' + (axis === 'x' ? sign > 0 ? 'D' : 'A' : sign > 0 ? 'S' : 'W')
      input.press(key)
      try {
        let n = 0
        while ((to - w.pos[axis]) * sign > 0.105 && ++n < 1400 && g.state.fling?.foot) step(1, 1 / 60, false)
      } finally { input.release(key) }
      step(7, 1 / 60, false)
      if (!g.state.fling?.foot || Math.abs(w.pos[axis] - to) > 0.27) throw new Error('stuck going to ' + axis + '=' + to + ' at ' + w.pos.toArray())
    }
  })
  await tap('m')
  await button('Routes')
  await page.locator('[data-route="' + id + '"]').click({ timeout: 4000 })
  await tick(15)
  assert.deepEqual(await page.evaluate(() => {
    const t = clod.game.guide.trial
    return [t.course.route.id, t.index, t.elapsed]
  }), [id, 0, 0])
}

const x = to => page.evaluate(to => walk('x', to), to)
const z = to => page.evaluate(to => walk('z', to), to)
const point = () => page.evaluate(() => {
  const g = clod.game.guide
  return [g.trial?.index, g.target?.name, g.room?.number, g.inside?.level, g.inside?.suite?.number]
})

async function indoors(id) {
  const { well, front, bx, bz } = await page.evaluate(() => {
    const a = clod.game.guide.target, b = a.building
    return { well: b.shell.well, front: a.front.x, bx: b.spec.x, bz: b.spec.z }
  })
  const hall = bz - 6.98
  await z(41.4); await x(0.32); await z(-10.73); await x(front); await z(hall)
  const now = () => page.evaluate(() => clod.game.guide.trial.elapsed)
  const frozen = await now()
  assert.ok(frozen > 0)
  await tap('m')
  await tick(120)
  assert.equal(await now(), frozen, 'the stopwatch kept running on the map')
  assert.equal(await page.locator('.floor-plan h2').innerText(), 'Ground')
  await button('Up')
  assert.equal(await page.locator('.floor-plan h2').innerText(), 'Floor 1')
  assert.equal(await page.locator('.floor-plan .directory [aria-pressed=true] b').innerText(), id === 'hotel' ? '103' : '104')
  await tap('m')
  let level = 0
  const numbers = id === 'hotel' ? [103, 208] : [104, 305, 506]
  for (const number of numbers) {
    while (level < Math.floor(number / 100)) {
      await x(bx + well.x - 0.64); await z(bz - 7.96 - well.run - 0.64)
      await x(bx + well.x + 0.64); await z(hall)
      assert.equal((await point())[3], ++level)
    }
    const room = await page.evaluate(() => {
      const r = clod.game.guide.room
      return { x: r.at.x, number: r.number, front: r.front }
    })
    assert.equal(room.number, number)
    await x(room.x); await z(bz - (room.front ? 5.03 : 8.94))
    assert.equal((await point())[4], number)
    await z(hall)
  }
}

async function outside(id) {
  if (id === 'lunch') {
    await z(33); await x(-7.18); await z(36); await x(-10.43)
    assert.deepEqual((await point()).slice(0, 2), [1, 'Crumbs'])
    await x(-7.18); await z(20.02); await x(-10.43)
    assert.deepEqual((await point()).slice(0, 2), [2, 'Plaice Holder'])
    await x(0); await z(24.4); await x(10.43)
  } else {
    await z(40.5); await x(10.45)
    assert.deepEqual((await point()).slice(0, 2), [1, 'Glazed & Confused'])
    await x(0.3); await z(-16.5); await x(6.2); await z(-24.12); await x(10.5)
    assert.deepEqual((await point()).slice(0, 2), [2, 'The Old Bank'])
    await x(6.2); await z(-43); await x(16.4); await z(-77); await x(37.45)
  }
}

try {
  await page.evaluate(() => bot.clean())
  const times = {}
  for (const route of [...ROUTES, ROUTES[0]]) {
    const { id, name, fee } = route
    await start(id)
    if (id === 'hotel' || id === 'office') await indoors(id)
    else await outside(id)
    const result = await page.evaluate(({ id, name }) => {
      const { game: g, save, step, input } = clod, f = g.state.fling
      const lines = f.claim.lines.filter(l => l.text === name).map(l => l.amount)
      const time = JSON.parse(localStorage.getItem('act-of-clod.v1')).times?.[id]
      const progress = g.guide.progress, before = save.lifetime
      input.press('KeyE'); input.release('KeyE'); step(2, 1 / 60, false)
      return { progress, lines, time, state: g.state.kind, paid: save.lifetime - before, due: f.claim.total - f.advance }
    }, { id, name })
    assert.match(result.progress, /^(New best|Finished) · \d+:\d\d\.\d\d$/)
    assert.equal(result.state, 'claim')
    assert.ok(result.time > 0 && result.time <= (times[id] ?? Infinity))
    assert.deepEqual(result.lines, times[id] ? [] : [fee])
    assert.equal(result.paid, result.due + Math.round(result.due * 0.1 / 5) * 5, 'paid an advance twice')
    times[id] = result.time
    console.log(name, result.progress, result.lines)
  }
  await page.reload()
  await page.waitForFunction('document.documentElement.dataset.ready')
  assert.deepEqual(await page.evaluate(() => clod.save.times), times)
  assert.deepEqual(errors, [])
} finally { await browser.close() }
