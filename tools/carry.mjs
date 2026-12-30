// node tools/carry.mjs [60] [--stairs] — use the on-foot controls in town.
import assert from 'node:assert/strict'
import { launch, painted, ready } from './browser.mjs'

const hz = Number(process.argv[2] ?? 60)
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 980, height: 552 }, hasTouch: true, isMobile: true })
  const errors = []
  await ready(page, '?manual&q=low&blank', errors)
  await page.evaluate(hz => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod, { life } = g.town
    const tick = s => step(Math.round(hz * s), 1 / hz, false)
    const pad = { connected: true, id: 'Test pad', mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    navigator.getGamepads = () => [pad]
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    tick(.3)
    life.traffic.most = 0
    for (const driver of life.traffic.drivers) driver.car.leave()
    const c = life.streets.people[0], a = c.actor, { walker: me } = g
    const office = g.town.buildings[0], shop = g.town.buildings[4]
    const door = shop.shell.doors.find(d => d.outside).thing
    const inward = new T.Vector3(0, 0, -1).applyQuaternion(door.home.q)
    const start = (where, device) => {
      g.state.fling?.finish()
      a.leave()
      input.flush()
      input.use(device)
      let at = new T.Vector3(6.95, .29, 39.1), heading = 0
      if (where === 'door') {
        at = door.home.p.clone().setY(.38).addScaledVector(inward, -2.23)
        heading = Math.atan2(inward.x, -inward.z)
      } else if (where === 'roof') {
        at.set(...office.shell.to(office.shell.well.x + .64, office.spec.h + .35, -4.6))
        heading = -office.spec.ry
      }
      g.stroll(at, heading, false, () => {})
      tick(.3)
      for (const { actor } of life.streets.people) if (actor.at.distanceTo(me.pos) < 6) actor.leave()
      c.feet.reset()
      const dist = where === 'far' ? 2.51 : 1.043
      const p = me.pos.clone().add(new T.Vector3(Math.sin(heading) * dist, -.02, -Math.cos(heading) * dist))
      const build = where === 'heavy' ? { wide: 1.24, tall: 1.08, belly: .85 } : { wide: .91, tall: .96, belly: .1 }
      a.cast({ ...a.who, look: { ...a.who.look, ...build }, prop: 'none' }, p, -heading, 'Part-time witness')
      // The staged neighbour starts on the same storey as the visitor.
      a.floor = where === 'roof' ? () => p.y - .86 : undefined
      c.mind = { kind: 'idle', act: 'stand', left: 80, prop: null }
      c.route = []
      c.from = life.streets.map.nearest(p.x, p.z)
      tick(.16)
    }
    const read = () => {
      const { fling: f } = g.state, { foot } = f, { body } = a.thing, m = g.moment
      const wrist = h => {
        const arm = g.ragdoll.limbs['fore' + h.side].body
        return new T.Vector3(0, -.17, 0).applyQuaternion(arm.rotation()).add(arm.translation()).distanceTo(h.at)
      }
      const grip = foot?.carry?.reach
      return {
        up: a.up, shown: a.shown && a.fig.shown, walking: !!foot, body: body.isEnabled(), dynamic: body.isDynamic(),
        ready: !!m?.carrying, pickup: !!m?.pickup, state: a.thing.state, at: a.fig.p.toArray(), me: me.pos.toArray(),
        grounded: me.grounded, car: !!foot?.drive.car, flipping: me.flips.active, held: a.held,
        grip: grip?.other ? Math.max(wrist(grip), wrist(grip.other)) : null, spin: body.angvel().x,
        credited: f.blame.mine(a.thing), lines: f.claim.lines.filter(l => l.text === a.thing.name).length,
        speed: Math.hypot(me.vel.x, me.vel.z), gap: a.at.clone().sub(door.home.p).dot(inward),
        facing: me.yaw, heading: g.rig.heading, offset: g.rig.shoulder.offset,
        windows: f.claim.lines.filter(l => l.text.startsWith('Suits You window')).length,
        keys: document.querySelector('.hud .keys').textContent,
        labels: [...document.querySelectorAll('.thumb')].filter(b => b.checkVisibility()).map(b => b.textContent),
        speech: [...document.querySelectorAll('.bubble')].map(e => e.textContent),
      }
    }
    window.liftTest = { tick, read, start, pad, a, g, door, office, me }
  }, hz)
  const key = page.keyboard
  const start = (where = 'street', device = 'keys') => page.evaluate(([where, device]) => {
    liftTest.start(where, device)
    return liftTest.read()
  }, [where, device])
  const wait = seconds => page.evaluate(s => {
    liftTest.tick(s)
    return liftTest.read()
  }, seconds)
  const shot = async name => {
    if (!process.env.OUT) return
    await page.evaluate(() => clod.step(0))
    await painted(page)
    await page.screenshot({ path: process.env.OUT + '/carry-' + name + '.png' })
  }
  if (process.argv.includes('--stairs')) {
    const roof = await start('roof')
    assert.ok(roof.pickup && roof.me[1] > 14)
    await key.press('g')
    assert.ok((await wait(1.07)).ready)
    await key.down('w')
    const flight = await page.evaluate(hz => {
      const { g, tick, office, me, a } = liftTest
      const floors = new Set(), flights = new Set()
      for (let i = 0; i < 30 * hz && office.local(me.pos).z < -3.7; i++) {
        tick(1 / hz)
        if (!g.moment?.carrying || a.held !== 'lifted' || !a.shown) throw Error('Lost grip ' + JSON.stringify(liftTest.read()))
        if (g.guide.flight !== null) flights.add(g.guide.flight)
        if (g.guide.inside?.area === 'Hall') floors.add(g.guide.inside.level)
      }
      return { flights: [...flights], floors: [...floors], y: me.pos.y, z: office.local(me.pos).z }
    }, hz)
    await key.up('w')
    await wait(.25)
    await shot('lobby')
    assert.deepEqual(flight.flights, [3, 2, 1, 0])
    assert.deepEqual(flight.floors, [3, 2, 1, 0])
    assert.ok(flight.y < 1.3 && flight.z > -4, JSON.stringify(flight))
    await key.press('g')
    const placed = await wait(1.27)
    assert.ok(placed.up && placed.body && placed.at[1] < 1.25 && !placed.lines, JSON.stringify(placed))
    await page.evaluate(() => {
      const { g, a } = liftTest
      g.town.life.visitors.get(a).floor.setEnabled(false)
    })
    const falling = await wait(.05)
    assert.ok(!falling.up && falling.dynamic, 'removing the supporting floor should dislodge the visitor')
    console.log('PASS', hz, 'Hz — carried a neighbour down four flights into the lobby')
  } else {
    assert.equal((await start('far')).pickup, false)
    await key.press('g')
    assert.ok(!(await wait(.84)).held)
    const heavy = await start('heavy')
    assert.ok(heavy.pickup)
    await key.press('g')
    const strain = await wait(.66)
    assert.ok(strain.body && !strain.ready && strain.grip < .07 && strain.grip !== null, JSON.stringify(strain))
    assert.ok(Math.abs(strain.at[1] - heavy.at[1]) < .01 && strain.speech.includes('Too heavy!'))
    await shot('heavy')
    const back = await wait(.86)
    assert.ok(back.up && !back.lines && !back.credited)

    const close = await start()
    assert.ok(close.pickup && close.keys.includes('Pick up'))
    await key.press('g')
    const ready = await wait(1.11)
    assert.ok(ready.ready && ready.shown && !ready.body && ready.at[1] - close.at[1] > .35)
    assert.ok(ready.grip !== null && ready.grip < .04, JSON.stringify(ready))
    await shot('held')
    for (const action of ['e', 'h', 'x', 'Space']) await key.press(action)
    await key.down('Shift')
    await key.down('w')
    const stride = await wait(.49)
    await key.up('w')
    await key.up('Shift')
    assert.ok(stride.ready && stride.grounded && stride.speed > 1.6 && stride.speed < 3.4)
    assert.ok(!stride.car && !stride.flipping && stride.grip !== null && stride.grip < .06)
    const rest = await wait(.18)
    await key.press('g')
    const down = await wait(.75)
    assert.ok(down.up && down.body && down.shown && !down.lines && !down.credited, JSON.stringify(down))
    assert.ok(Math.abs(down.at[1] - close.at[1]) < .05 && Math.abs(down.at[2] - rest.at[2]) < .1)
    await shot('down')
    await key.press('g')
    const again = await wait(1.06)
    assert.ok(again.ready, JSON.stringify(again))
    await key.press('q')
    assert.equal((await wait(.1)).lines, 0)
    const thrown = await wait(.23)
    assert.ok(thrown.dynamic && thrown.body && thrown.credited && thrown.lines === 1 && thrown.at[2] < again.at[2] - .4, JSON.stringify(thrown))
    assert.ok(Math.abs(thrown.spin) > 1)
    await shot('throw')
    assert.equal((await wait(.79)).lines, 1)

    await start()
    await key.press('g')
    await wait(.93)
    await page.evaluate(() => liftTest.g.state.fling.slap('A right hook', new clod.THREE.Vector3(1, 0, 0), false))
    const dropped = await wait(.11)
    assert.ok(!dropped.walking && dropped.dynamic && dropped.shown && dropped.body && !dropped.lines, JSON.stringify(dropped))

    await start('door')
    await key.press('g')
    await wait(1.15)
    await key.down('w')
    const blocked = await wait(.86)
    await key.up('w')
    assert.ok(blocked.ready && blocked.gap < -.27 && blocked.speed < .1, JSON.stringify(blocked))
    await shot('closed')
    await key.down('s')
    await wait(.58)
    await key.up('s')
    await wait(.2)
    const opened = await page.evaluate(() => {
      const { g, door, me } = liftTest
      return g.town.doors.open(door, me.pos, true, false)
    })
    assert.ok(opened)
    await wait(.71)
    await key.down('w')
    const inside = await wait(1.72)
    await key.up('w')
    assert.ok(inside.ready && inside.gap > 1.2 && inside.shown, JSON.stringify(inside))
    await shot('inside')
    await wait(.22)
    await key.press('g')
    const visitor = await wait(.9)
    assert.ok(visitor.up && visitor.shown && !visitor.lines && visitor.gap > 1.1, JSON.stringify(visitor))
    await page.evaluate(() => {
      const { g, a } = liftTest
      g.town.life.scare(a.at, 1.2)
    })
    const stays = await wait(.85)
    assert.ok(stays.up && stays.shown && Math.abs(visitor.gap - stays.gap) < .1, 'a scare sent the visitor through a wall')
    await shot('visiting')
    await key.press('g')
    assert.ok((await wait(1.11)).ready)
    await key.press('Enter')
    await page.evaluate(() => liftTest.tick(.08))
    assert.ok(await page.locator('[data-confirm=sling]').isVisible())
    await key.press('Escape')
    assert.ok((await wait(.26)).ready, 'cancelling an exit dropped the passenger')

    const pad = async (n, down) => page.evaluate(([n, down]) => {
      liftTest.pad.buttons[n] = { pressed: down, value: Number(down) }
    }, [n, down])
    await start('street', 'pad')
    await pad(6, true)
    const reverse = await page.evaluate(() => clod.input.read(1 / 60, true, false))
    assert.ok(reverse.y < 0 && !reverse.lift)
    assert.ok(!(await wait(.12)).held)
    await pad(6, false)
    await wait(.12)
    await pad(6, true)
    const held = await wait(1.17)
    assert.ok(held.ready && held.keys.includes('LB') && held.keys.includes('LT'), JSON.stringify(held))
    await pad(6, false)
    await pad(4, true)
    const lob = await wait(.45)
    await pad(4, false)
    assert.ok(lob.dynamic && lob.credited && lob.lines === 1)

    const lift = page.locator('.thumb.lift'), smack = page.locator('.thumb.smack')
    await start('far', 'touch')
    assert.ok(await lift.isHidden())
    await start('street', 'touch')
    const sizes = [[1024, 768], [568, 320], [320, 568], [390, 844]]
    for (const action of ['pickup', 'carry']) {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height })
        await painted(page)
        const view = await wait(.05)
        assert.ok(view.labels.includes(action === 'carry' ? 'Set down' : 'Pick up'), JSON.stringify(view))
        if (action === 'carry') assert.deepEqual(view.labels.sort(), ['Throw', 'Set down', 'Sling', 'II'].sort())
        const conflicts = await page.evaluate(() => {
          const buttons = [...document.querySelectorAll('.thumb, .stick')].filter(e => e.checkVisibility())
          return buttons.filter(b => b.matches('.lift, .smack')).flatMap(b => {
            const r = b.getBoundingClientRect()
            if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return [b.textContent]
            return buttons.filter(e => {
              const t = e.getBoundingClientRect()
              return b !== e && t.right > r.left && t.left < r.right && t.top < r.bottom && t.bottom > r.top
            }).map(e => b.textContent + ' overlaps ' + e.textContent)
          })
        })
        assert.deepEqual(conflicts, [], width + ' × ' + height)
        await shot(action + '-' + width)
      }
      await lift.tap()
      await wait(1.05)
    }
    assert.ok((await wait(.1)).up)
    await lift.tap()
    assert.ok((await wait(.92)).ready)
    await smack.tap()
    const phone = await wait(.39)
    assert.ok(phone.dynamic && phone.credited && phone.lines === 1)

    await page.setViewportSize({ width: 980, height: 552 })
    await start()
    await key.press('g')
    await wait(1.2)
    await key.down('l')
    await wait(.42)
    await key.up('l')
    const aiming = await wait(.54)
    assert.ok(aiming.ready && Math.abs(aiming.offset) < .11 && aiming.heading > .85 && !aiming.windows)
    assert.ok(Math.abs(aiming.facing + aiming.heading - Math.PI) < .07)
    await shot('aim')
    await key.down('i')
    await wait(.10)
    await key.up('i')
    await wait(.17)
    await page.evaluate(() => clod.input.unlock())
    await page.waitForFunction(() => !document.pointerLockElement)
    await page.mouse.click(474, 261)
    await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 4000 })
    assert.ok((await wait(.14)).ready, 'capturing the mouse must not throw')
    await page.mouse.click(474, 261)
    await wait(.53)
    await shot('pane')
    const linked = await wait(.52)
    assert.ok(linked.credited && linked.lines === 1 && linked.windows === 1, JSON.stringify(linked))
    const recovered = await wait(4.4)
    assert.ok(recovered.up && recovered.shown && recovered.gap > .25 && recovered.lines === 1, JSON.stringify(recovered))
    await start()
    await key.press('g')
    assert.ok((await wait(1.1)).ready)
    await key.press('Enter')
    await page.evaluate(() => liftTest.tick(.08))
    await page.locator('[data-confirm=sling]').click()
    await page.evaluate(() => liftTest.tick(.4))
    assert.equal(await page.evaluate(() => !!liftTest.a.held), false, 'leaving the fling kept someone in our hands')
    console.log('PASS', hz, 'Hz — weight, grip, steps, set-down, aim, linked throw, stumble, door, controller, touch')
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
