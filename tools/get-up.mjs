// The input can arrive during hit stop. Hold it until the pavement,
// not the apex, and leave enough time to walk away from a second swing.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

const browser = await launch(), errors = []
try {
  const page = await browser.newPage({ viewport: { width: 844, height: 475 }, hasTouch: true })
  // Replay the same limb scatter when checking a tap between frames.
  await page.addInitScript(seed => {
    Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
  }, Number(process.env.SEED ?? 7891))
  await ready(page, '?manual&q=low&blank', errors)
  await page.evaluate(() => {
    const { game: g, input, step, THREE } = clod
    const { town, walker: w, ragdoll: r } = g
    const v = (...a) => new THREE.Vector3(...a)
    const pad = { connected: true, mapping: 'standard', id: 'Test pad', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    let hz, f
    const tick = (n = 1) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key); tick() }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, slaps: f?.slaps, pos: bot.pos(), kind: g.moment?.kind }))
    }
    function start(rate = 60, seat = false) {
      hz = rate
      bot.clean()
      input.flush()
      input.use('keys')
      navigator.getGamepads = () => []
      g.setting({ mode: 'roam', weather: 'clear', time: 'day' })
      g.play('roam')
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      if (!seat) g.stroll(v(0, .02, 20), 0, false, () => {})
      tick(Math.ceil(hz / 4))
      f = g.state.fling
      return f
    }
    function hit(rate, device = 'keys') {
      start(rate)
      if (device === 'touch') input.use('touch')
      if (device === 'pad') navigator.getGamepads = () => [pad]
      f.slap('Test', v(1, 0, 0), false)
      need(!f.foot && f.slaps === 1, 'no knockdown')
      tick()
      need(g.moment.recover, 'missing prompt')
    }
    function recover(quick = true) {
      let frames = 0, rise, floor
      while (frames < 4 * hz && (!f.foot || w.recovering)) {
        const chest = r.position(v())
        tick()
        if (f.foot && rise === undefined) {
          rise = frames / hz
          floor = w.pos.clone()
          need(chest.y < .9 && rise > .45, 'stood in midair')
          if (quick) need(Math.hypot(chest.x - floor.x, chest.z - floor.z) <= .48, 'jumped to a distant spot')
        }
        frames++
      }
      need(f.foot && !w.recovering && f.slaps === 1 && w.grounded, 'hit twice or stuck lying down')
      const time = frames / hz
      if (quick) need(time < 1.68 && time - rise < .4, 'missed quick rise ' + [time, rise])
      else need(time > 1.68, 'skipped natural recovery')
      need(g.moment.kind === 'foot' && !g.moment.recover, 'stale prompt')
      return { hz, rise, time, floor }
    }
    Object.assign(window, { trial: { start, tick, tap, hit, recover, pad, need, v } })
  })
  const rows = []
  for (const [hz, code] of [[30, 'ArrowUp'], [60, 'w'], [120, 'Space']]) {
    await page.evaluate(hz => trial.hit(hz), hz)
    const hints = await page.locator('.hud .keys').innerText()
    assert.ok(hints.includes('Get up') && hints.includes('Space') && !hints.includes('Flop'), hints)
    // Send both events before the next frame.
    await page.keyboard.press(code)
    const { time, rise } = await page.evaluate(() => trial.recover())
    rows.push({ hz, code, rise, time })
  }
  await page.evaluate(() => trial.hit(60, 'touch'))
  const jump = page.locator('.thumb.flop')
  assert.equal(await jump.innerText(), 'Get up')
  assert.equal(await page.locator('.thumb.finish').innerText(), 'Sling')
  assert.ok(await page.locator('.meter.nerve').isHidden())
  assert.ok(!/Free fall/.test(await page.locator('.hud').innerText()))
  assert.equal(await page.locator('.thumb.hang, .thumb.pose, .thumb.board, .thumb.gas, .dials').filter({ visible: true }).count(), 0)
  await jump.tap()
  await page.evaluate(() => trial.recover())
  assert.equal(await jump.innerText(), 'Jump')
  await page.evaluate(() => {
    const { hit, recover, need, tick, pad, tap } = trial
    for (const stick of [true, false]) {
      hit(60, 'pad')
      if (stick) pad.axes[1] = -1
      else pad.buttons[0] = { pressed: true, value: 1 }
      tick()
      pad.axes[1] = 0
      pad.buttons[0] = { pressed: false, value: 0 }
      need(document.querySelector('.hud .keys').textContent.includes('Left stick'), 'no pad hint')
      recover()
    }
    hit(60)
    recover(false)
    // A late input on the ground counts too. Repeated taps while
    // pushing up must not queue another jump or start boarding.
    hit(60)
    tick(57)
    const { game } = clod
    need(!game.state.fling.foot, 'missed the downed interval')
    tap('KeyW')
    tick(11)
    need(game.walker.recovering, 'late tap ignored')
    tap('KeyC')
    tap('Space')
    tick(17)
    need(!game.walker.recovering && game.walker.grounded && !game.state.fling.foot.drive.busy, 'tap leaked into next move')
  })
  const mob = await page.evaluate(() => {
    const { start, tick, tap, need, v } = trial, { game: g, input } = clod
    const { town, walker, ragdoll: r } = g, { grudges } = town
    let f = start()
    // Approach side by side, leaving the escape lane clear.
    for (const z of [-.49, .49]) grudges.provoke(v(-.71, 1, 20 + z), 'motorist')
    const both = grudges.pool.filter(a => a.active)
    tick(30)
    need(both.length === 2 && both.every(a => a.windup > 0) && f.foot, 'no warning before contact')
    tick(10)
    need(!f.foot && f.slaps === 1 && both.reduce((n, a) => n + a.left, 0) === 5, 'two hits in one step')
    input.press('KeyW')
    for (let i = 0; i < 180 && (!f.foot || walker.recovering); ++i) tick()
    need(f.foot && !walker.recovering && !f.canSlap && f.slaps === 1, 'chained knockdown')
    const from = walker.pos.clone()
    tick(46)
    const walked = from.distanceTo(walker.pos)
    need(f.slaps === 1 && walked > 1.7, 'no time to walk away')
    input.release('KeyW')
    tick(22)
    need(f.canSlap, 'protection never ended')
    // A driver, even on the near side of the car, cannot be pulled
    // through the door by a grudge or lifted out by a street vent.
    f = start(60, true)
    tap('KeyC')
    bot.transfer(true)
    const car = f.foot.drive.car
    const p = r.position(v())
    grudges.provoke(p.clone().add(v(-.85, 0, 0)), 'motorist')
    const driver = grudges.pool.find(a => a.active)
    driver.rest = 0
    grudges.step(1 / 120)
    f.slap('In the car', v(1, 0, 0), false)
    f.updraught(p, 2, 18)
    tick(10)
    need(f.foot?.drive.car === car && driver.left === 3 && f.slaps === 0, 'hit through a car')
    // A fixed wall stops a strike even inside arm's reach.
    f = start()
    const wall = town.site.add({ name: 'Screen', nature: 'fixed', cover: 'street', at: [-.44, 1, 20],
      value: 0, shapes: [{ kind: 'box', half: [.05, 1, 1] }] })
    tick(2)
    grudges.provoke(v(-.88, 1, 20), 'motorist')
    tick(55)
    need(!f.slaps && f.foot, 'hit through a wall')
    wall.body.setEnabled(false)
    tick(15)
    need(f.slaps === 1 && !f.foot, 'blocking fixture never in reach')
    return walked
  })
  await page.evaluate(() => {
    const { hit, tick, tap, start, need, v } = trial
    const { game, input } = clod
    hit(60)
    const f = game.state.fling
    // A queued blast at the landing spot still takes priority.
    f.explode(v(3, 0, 20), .65)
    f.hush = 3
    tap('Space')
    tick(105)
    need(!f.foot && f.blasts.length, 'got up over a live charge')
    f.hush = 0
    tick(5)
    need(!f.foot && !game.moment.recover, 'blast did not restore air control')
    hit(60)
    const car = game.town.parked.find(t => t.spec.burning && t.home.p.distanceTo(v(3, 0, 20)) < 10)
    tick(26)
    car.spec.onStrike(car, { at: car.home.p.clone(), speed: 24, v: v(0, 0, 24), by: null })
    tap('ArrowUp')
    tick(40)
    need(car.spec.burning() && !game.state.fling.foot, 'stood next to a burning car')
    // F is a deliberate dive. Space should keep flopping, including
    // after a motorist bats a sling shot back into the air.
    const dive = start()
    tap('KeyF')
    need(!dive.foot && !game.moment.recover, 'punch recovery leaked to a dive')
    const before = dive.nerve
    tap('Space')
    need(dive.nerve < before, 'lost dive flop')
    bot.clean()
    bot.fling()
    bot.last.slap('Volley', v(1, 0, 0), true)
    const nerve = bot.last.nerve
    tap('Space')
    need(bot.last.slaps === 1 && !game.moment.recover && bot.last.nerve < nerve, 'lost sling flop')
    input.flush()
  })
  assert.deepEqual(errors, [])
  console.table(rows)
  console.log('PASS get up, touch, pad, automatic rise, two attackers, driver, wall, blast and free air controls', { walked: mob })
} finally { await browser.close() }
