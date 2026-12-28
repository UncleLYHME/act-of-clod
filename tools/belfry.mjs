// From the normal street start, pin the tower, cross the plaza, climb and
// ring the bell, walk back out, demolish the tower and retry.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 960, height: 540 })
try {
  const step = (n = 2) => page.evaluate(n => clod.step(n, 1 / 60, false), n)
  const map = async () => { await page.keyboard.press('m'); await step() }
  const clock = page.getByRole('button', { name: /^Clock tower/ })
  await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input } = clod
    g.setting({ mode: 'roam', time: 'sunset', weather: 'rain' })
    g.play('roam')
    step(5, 1 / 60, false)
    // Keep this about the climb. No bus crossing our path on the walk over.
    const traffic = g.town.life.traffic
    traffic.most = 0
    for (const driver of traffic.drivers) driver.car.leave()
    input.look(-g.rig.yaw / (0.0022 * input.sensitivity), 0)
    step(3, 1 / 60, false)
  })
  await map()
  assert.match(await page.locator('.atlas header b').textContent(), /0 \/ 24/)
  await clock.click({ timeout: 3000 })
  await step()
  const summary = await page.evaluate(() => {
    const { game: g, step, input, save } = clod
    const w = g.walker, p = w.pos, a = g.guide, t = g.town.tower
    const wait = n => step(n, 1 / 60, false)
    const check = (ok, message) => {
      if (!ok) throw new Error(message + ' at ' + JSON.stringify({ pos: p, tower: a.tower, target: a.target?.name, onFoot: !!g.state.fling?.foot }))
    }
    const go = (axis, to) => {
      const sign = Math.sign(to - p[axis]), key = 'Key' + (axis === 'x' ? sign > 0 ? 'D' : 'A' : sign > 0 ? 'S' : 'W')
      input.press(key)
      try {
        for (let i = 0; i < 1700 && (to - p[axis]) * sign > 0.1 && g.state.fling?.foot; i++) wait(1)
      } finally { input.release(key) }
      wait(8)
      check(g.state.fling?.foot && Math.abs(to - p[axis]) < 0.23, 'Could not walk to ' + axis + '=' + to)
    }
    const x = n => go('x', n), z = n => go('z', n)
    const landing = n => {
      check(a.tower?.stage === n && a.tower.deck === (n === 6), 'Wrong landing ' + n)
      check(w.grounded && Math.abs(p.y - (1.03 + n * 3)) < 0.1, 'Missed landing ' + n)
      check(w.grip === 1 && g.town.indoors(p) && g.rig.reveal === 0 && g.climate.noise < 0.35, 'Not sheltered')
      check(document.querySelector('.street canvas').getAttribute('aria-label').includes('landing ' + n), 'Wrong pocket map')
    }
    check(a.target === a.lookout, 'Clock unpinned')
    z(41.4); x(0.32); z(-43); x(5.78); z(-80); x(0)
    z(-89.86)
    wait(38)
    landing(0)
    const drift = []
    for (let n = 0; n < 6; n++) {
      x(n % 2 ? 1.91 : -1.91)
      z(-92)
      const rest = p.clone()
      wait(45)
      drift.push(p.distanceTo(rest))
      check(w.grounded && drift.at(-1) < 0.01, 'Slipped')
      z(n % 2 ? -89.86 : -94.14)
      landing(n + 1)
    }
    check(!t.bell.knocked && !a.downTower && a.target === a.lookout, 'Premature payout')
    check(!g.state.fling.marks.has('peal'), 'Climbing alone counted as a peal')
    const play = g.sound.play.bind(g.sound), contacts = []
    g.sound.play = (key, o) => {
      if (key === 'bell' && o?.at?.y > 19) contacts.push(Math.abs(t.hinge.rotation.z - t.peal.clapper.rotation.z))
      play(key, o)
    }
    x(0); z(-90.45)
    check(t.bell.knocked && a.downTower && !a.target && g.state.fling.marks.has('bell'), 'Bell did not ring')
    check(Math.abs(t.hinge.rotation.z) > 0.01, 'Bell did not swing')
    wait(40)
    check(contacts.length && g.state.fling.marks.has('peal'), 'No credit at clapper contact')
    check(t.board.open && g.town.spout.erupting && g.state.fling.foot.panorama, 'No view from the board')
    check(g.rig.heading === g.rig.yaw && Math.abs(g.rig.heading) < 0.04, 'The view steered the walker')
    z(-89.86)
    check(!g.state.fling.foot.panorama, 'The view survived movement')
    const lines = () => g.state.fling.claim.lines.filter(l => l.text.includes('Town bell')).length
    const paid = lines()
    check(contacts.length === 1 && paid === 1, 'No bell sound or duplicated claim')
    input.press('KeyW'); wait(93); input.release('KeyW')
    check(contacts.length === 2 && contacts.every(angle => angle > .45), 'The bell did not strike twice at the rim ' + contacts)
    check(lines() === paid && !g.state.fling.foot.panorama, 'Repeated reward or camera takeover')
    g.sound.play = play
    z(-89.86)
    for (let n = 6; n > 0; n--) {
      x(n % 2 ? -1.91 : 1.91)
      z(n % 2 ? -89.86 : -94.14)
      landing(n - 1)
    }
    x(0); z(-82)
    check(w.grip < 1 && !a.tower && !g.town.indoors(p) && g.climate.noise > 0.65 && g.rig.reveal === 1, 'Still indoors')
    check(save.visits.length === 0 && !a.count, 'Tower counted as an address')
    a.pin(a.lookout)
    const base = t.blocks[0]
    base.loosen()
    base.spec.onKnock(base)
    wait(48)
    check(!t.standing && !a.target && t.blocks.every(b => b.state !== 'home'), 'Pin or stairs survived collapse')
    return { contacts, worstDrift: Math.max(...drift), status: a.progress }
  })
  console.log('Six flights both ways, pull, return and collapse', summary)
  await map()
  assert.ok(await clock.isDisabled())
  await map()
  assert.ok(await page.evaluate(() => {
    const { game: g, step, input } = clod
    g.retry()
    step(5, 1 / 60, false)
    if (g.state.kind !== 'claim') throw new Error('No bill for the climb')
    g.retry()
    step(5, 1 / 60, false)
    const t = g.town.tower
    if (!g.state.fling?.foot || !t.standing || t.bell.knocked || t.board.unlocked || t.hinge.rotation.z !== 0 || g.guide.target) return false
    input.press('KeyE'); input.release('KeyE'); step(3, 1 / 60, false)
    return g.state.kind === 'aim' && g.mode.id === 'single'
  }), 'Tower did not reset')
  // Repeat the last few paces with an early press and from the end of the
  // lowered board. Normal traffic and street events are back on.
  for (const early of [false, true]) {
    const dive = await page.evaluate(early => {
      const { game: g, input, step, THREE: T } = clod
      const wait = n => step(n, 1 / 60, false)
      const tap = (key, n) => { input.press(key); wait(n); input.release(key) }
      const check = (ok, why) => { if (!ok) throw new Error(why) }
      g.town.life.wild = true
      g.play('roam')
      wait(5)
      g.stroll(new T.Vector3(0, 18.35, -89.73), 0, false, () => {})
      const f = g.state.fling, t = g.town.tower, view = () => g.camera.getWorldDirection(new T.Vector3())
      wait(40)
      check(!t.board.unlocked && !g.town.spout.highDive, 'Stale board or launch')
      tap('KeyW', 14)
      check(f.foot.highDive && !t.board.open && g.moment.highDive, 'No dive prompt')
      if (!early) {
        wait(50)
        check(f.foot.panorama && view().z > 0.7, 'Missed the fountain')
        input.look(6, 0)
        wait(1)
        check(!f.foot.panorama && view().z < -0.9, 'Looking did not cancel')
        tap('KeyS', 33)
        wait(14)
        check(g.walker.grounded && g.walker.pos.z > -88.65 && f.foot.highDive, 'Could not stand on the board')
      }
      tap('KeyF', 1)
      if (early) check(f.foot && !t.board.open, 'Left before the rail opened')
      for (let i = 0; i < 40 && f.foot; i++) wait(1)
      check(!f.foot && t.board.open && g.town.spout.highDive, 'Missed the launch')
      check(g.doll.opacity === 0, 'The camera is in the shirt')
      wait(38)
      check(g.doll.opacity === 1, 'Invisible claimant')
      wait(166)
      check(f.marks.has('plunge') && f.marks.has('geyser') && !g.town.spout.highDive, 'Missed the water')
      return f.claim.lines.filter(l => l.text === 'High dive, low excess').map(l => l.amount)
    }, early)
    assert.deepEqual(dive, [4000])
    console.log(early ? 'Early press' : 'Board edge', 'one high dive', dive[0])
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
