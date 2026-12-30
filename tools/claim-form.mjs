// File a real claim. Then give the same form enough entries to need both folds.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

const browser = await launch(), errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1640, height: 950 }, hasTouch: true })
  await ready(page, '?manual&q=low', errors)
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready
    for (const a of document.querySelector('.form').getAnimations({ subtree: true })) a.finish()
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  const picture = async name => {
    if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/' + name + '.png' })
  }
  const lifetime = await page.evaluate(() => {
    const { game, step } = clod
    bot.clean()
    const menus = game.menus, show = menus.form.bind(menus)
    menus.form = (d, actions) => {
      window.bill = { d, actions, show }
      show(d, actions)
    }
    bot.fling({ pitch: -.16, yaw: .36, pull: .76 })
    for (let i = 0; i < 13; i++) step(6, 1 / 60, true)
    bot.finish()
    step(3)
    return clod.save.lifetime
  })
  await page.waitForFunction(() => !document.pointerLockElement)
  await settle()
  await picture('paid')

  const amount = () => page.evaluate(() => {
    const number = e => Number(e.textContent.replace(/[$,]/g, ''))
    const numbers = [...document.querySelectorAll('.form tr:not(.folded) td:last-child, .breakdown b')].filter(e => e.offsetWidth)
    return [numbers.reduce((n, e) => n + number(e), 0), number(document.querySelector('.form output'))]
  })
  const [charges, total] = await amount()
  assert.equal(charges, total, 'folded amounts must add up to the payout')
  const folds = page.locator('.form .breakdown')
  const details = page.locator('.form .detail:not([hidden]) tr')
  for (const b of await folds.all()) await b.click()
  assert.deepEqual(await amount(), [total, total])
  await picture('unfolded')
  assert.ok(await page.locator('.watch').isVisible(), 'a replay was recorded')
  await page.locator('.watch').click()
  await page.getByRole('button', { name: 'Back to claim' }).click()
  assert.deepEqual(await amount(), [total, total])

  const expected = await page.evaluate(() => {
    const { d, show, actions } = bill
    const extras = Array.from({ length: 8 }, (_, i) => ['Clause ' + (i + 1), 250])
    extras.push(['Uninsured, -10%', -300])
    for (let i = 0; i < 40; i++) d.claim.feat('Incident with lamppost ' + (i + 1), 65)
    const payout = d.claim.total + 1700
    bill.long = () => show({ ...d, extras, payout }, actions)
    window.pad = { connected: true, mapping: 'standard', id: 'Test pad', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    navigator.getGamepads = () => [pad]
    return { payout, count: d.claim.lines.length + extras.length - 7 }
  })
  const press = i => page.evaluate(i => {
    pad.buttons[i].pressed = true
    clod.step(2, 1 / 60, false)
    pad.buttons[i].pressed = false
    clod.step(2, 1 / 60, false)
  }, i)
  for (const [width, height] of [[1280, 720], [320, 568], [568, 320], [480, 320]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => { bill.long(); clod.step(48, 1 / 60, false) })
    await settle()
    await picture('summary-' + width)
    assert.equal(await folds.count(), 2)
    for (const i of [1, 0]) {
      await press(12)
      const toggle = folds.nth(i)
      assert.ok(await toggle.evaluate(e => {
        const r = e.getBoundingClientRect()
        return e === document.activeElement && r.top >= 0 && r.bottom <= document.querySelector('.form footer').getBoundingClientRect().top
      }), 'Up to reach the subtotal above the footer at ' + width)
      await press(0)
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true')
      assert.deepEqual(await amount(), [expected.payout, expected.payout])
    }
    assert.equal(await details.count(), expected.count)
    assert.equal(await page.locator('.claim').evaluate(e => e.scrollWidth - e.clientWidth), 0)
    await picture('all-' + width)
    for (const usePad of [true, false]) {
      const seen = new Set()
      const move = down => usePad ? press(down ? 13 : 12) : page.keyboard.press(down ? 'ArrowDown' : 'ArrowUp')
      for (let i = 0; i < 60; i++) {
        const rows = await details.evaluateAll(list => {
          const top = document.querySelector('.claim').getBoundingClientRect().top
          const bottom = document.querySelector('.form footer').getBoundingClientRect().top
          return list.flatMap((row, j) => {
            const r = row.getBoundingClientRect()
            return r.top >= top - 1 && r.bottom <= bottom + 1 ? [j] : []
          })
        })
        for (const row of rows) seen.add(row)
        if (await page.locator('.form footer :focus').count()) break
        await move(true)
      }
      assert.equal(seen.size, expected.count, 'skipped a row with ' + (usePad ? 'pad' : 'arrows') + ' at ' + width)
      assert.ok(await page.locator('.form footer .main:focus').count())
      // Down belongs to page reading. Every footer action, including
      // Menu, must be reachable on the same line even in short windows.
      for (let i = 0; i < 3; i++) {
        if (usePad) await press(15)
        else await page.keyboard.press('ArrowRight')
      }
      assert.ok(await page.locator('.form footer .quiet:focus').count(), 'Menu was stranded at ' + width)
      // Up from the footer starts with the last section. The next
      // pass should start with the first, with both lists still open.
      await move(false)
      if (usePad) await move(false)
    }
    await page.keyboard.press('Enter')
    await page.keyboard.press('ArrowUp')
    await page.keyboard.press('Space')
    assert.equal(await details.count(), 0)
    for (const b of await folds.all()) {
      await b.tap()
      await b.tap()
    }
    assert.equal(await details.count(), 0)
    assert.deepEqual(await amount(), [expected.payout, expected.payout])
    assert.equal(await page.evaluate(() => clod.save.lifetime), lifetime, 'looking changed the wallet')
  }
  // Face the street with the shop door at Gary's back. Filing from
  // eye level used to leave only a shirt beside the form.
  await page.setViewportSize({ width: 896, height: 504 })
  const shot = await page.evaluate(() => {
    const { game, step, camera, THREE: T } = clod
    bot.clean()
    game.play('roam')
    step(10, 1 / 60, false)
    const door = game.town.buildings[4].shell.doors.find(d => d.outside).thing
    const out = new T.Vector3(0, 0, 1).applyQuaternion(door.home.q)
    const at = door.home.p.clone().setY(.76).addScaledVector(out, .94)
    game.stroll(at, Math.atan2(out.x, -out.z), false, () => {})
    step(49, 1 / 60, false)
    game.state.fling.claim.feat('Office mishap', 1567)
    game.state.fling.finish()
    step(1, 1 / 60, false)
    let nearest = Infinity
    for (let i = 0; i < 160; i++) {
      step(1, 1 / 60, false)
      nearest = Math.min(nearest, camera.position.distanceTo(game.ragdoll.position(at)))
    }
    step(1, 1 / 60, true)
    const x = (game.ragdoll.position(at).project(camera).x + 1) * innerWidth / 2
    return { state: game.state.kind, nearest, x }
  })
  await settle()
  await picture('street')
  assert.equal(shot.state, 'claim')
  assert.ok(shot.nearest > 3, 'camera inside the claimant at the door ' + JSON.stringify(shot))
  const edge = (await page.locator('.form').boundingBox()).x
  assert.ok(Math.abs(shot.x - edge * .5) < 12, 'claimant behind the form ' + JSON.stringify({ edge, shot }))
  // Finish in the cab. The last driving frame must keep its mirrors,
  // then cut directly to the wide shot without a flash of chase view.
  const cab = await page.evaluate(() => {
    const { game, input, step, camera, THREE: T } = clod
    const tap = key => { input.press(key); input.release(key); step(1, 1 / 60, false) }
    bot.clean()
    game.play('roam')
    step(10, 1 / 60, false)
    tap('KeyC')
    bot.transfer(true)
    tap('KeyV')
    step(24, 1 / 60, false)
    const dist = () => camera.position.distanceTo(game.ragdoll.position(new T.Vector3()))
    const before = dist()
    game.state.fling.claim.feat('Fare', 150)
    bot.endWalk()
    step(1, 1 / 60, false) // the frame that settles the confirmed walk
    const filed = dist(), mirrors = game.rig.driverView.active
    step(1, 1 / 60, true)
    return { before, filed, mirrors, after: dist(), active: game.rig.driverView.active, state: game.state.kind }
  })
  assert.ok(cab.state === 'claim' && cab.mirrors && !cab.active, JSON.stringify(cab))
  assert.ok(cab.before < 1 && cab.filed < 1 && cab.after > 5, JSON.stringify(cab))
  await settle()
  await picture('driver')
  // Indoors the follow camera already knows how to cut from eye level
  // to the street in Calm. A walker passing the shop mustn't move it.
  const office = await page.evaluate(() => {
    const { game, step, camera, THREE: T } = clod
    bot.clean()
    game.play('roam')
    game.rig.calm = true
    step(10, 1 / 60, false)
    const door = game.town.buildings[4].shell.doors.find(d => d.outside).thing
    const out = new T.Vector3(0, 0, 1).applyQuaternion(door.home.q)
    const at = door.home.p.clone().setY(.76).addScaledVector(out, -2.34)
    game.stroll(at, Math.atan2(-out.x, out.z) + .5, false, () => {})
    step(90, 1 / 60, false)
    const inside = game.rig.indoors
    game.state.fling.claim.feat('Office mishap', 1567)
    game.state.fling.finish()
    step(2, 1 / 60, false)
    const start = camera.position.clone()
    let drift = 0
    for (let i = 0; i < 120; i++) {
      step(1, 1 / 60, false)
      drift = Math.max(drift, start.distanceTo(camera.position))
    }
    step(1, 1 / 60, true)
    return { inside, state: game.state.kind, distance: start.distanceTo(at), drift }
  })
  assert.ok(office.inside && office.state === 'claim' && office.distance > 3 && office.drift < .1, JSON.stringify(office))
  await settle()
  await picture('indoors')
  assert.deepEqual(errors, [])
  console.log('PASS replay, pad, keys and taps, hidden entries', expected.count)
} finally {
  await browser.close()
}
