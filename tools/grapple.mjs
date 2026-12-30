// node tools/grapple.mjs [60] — full casts using the normal input and walking controller.
import assert from 'node:assert/strict'
import { launch, painted, ready } from './browser.mjs'

const hz = Number(process.argv[2] ?? 60)
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1064, height: 611 }, hasTouch: true, isMobile: true })
  const errors = []
  await ready(page, '?manual&q=low&blank', errors)
  await page.evaluate(hz => {
    const { game: g, input, THREE: T, step } = clod, { life } = g.town, me = g.walker
    const tick = (seconds = 1 / hz) => step(Math.round(hz * seconds), 1 / hz, false)
    const pad = { connected: true, id: 'Test pad', mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    navigator.getGamepads = () => [pad]
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    tick(.3)
    life.traffic.most = 0
    for (const d of life.traffic.drivers) d.car.leave()
    // Leave the street furniture and both parked cars in place.
    const start = (x, z, heading, device) => {
      g.state.fling?.finish()
      for (const { actor } of life.streets.people) if (Math.hypot(actor.at.x - x, actor.at.z - z) < 7) actor.leave()
      input.flush()
      input.use(device)
      g.stroll(new T.Vector3(x, .29, z), heading, false, () => {})
      tick(.34)
    }
    const aim = (x, y, z) => {
      // Take the actual shoulder offset into account on a narrow phone.
      for (let i = 0; i < 4; ++i) {
        const d = new T.Vector3(x, y, z).sub(g.camera.position)
        g.rig.yaw = Math.atan2(d.x, -d.z)
        g.rig.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
        tick()
      }
    }
    const read = () => {
      const f = g.state.fling, h = f.hook, { cue } = h
      const cars = [g.town.parked[0], g.town.parked[4]]
      return {
        mode: cue?.mode, label: cue?.label, ready: cue?.ready, target: h.target?.thing.name,
        pin: h.first?.thing.name, count: h.lines.length, at: me.pos.toArray(), v: me.vel.toArray(),
        floor: me.underfoot?.name, grounded: me.grounded, taut: h.winch?.pin.at.distanceTo(me.pos),
        x: cars.map(t => t.body.translation().x), credit: cars.map(t => f.blame.mine(t)),
        paid: cars.map(t => f.claim.lines.filter(l => l.text === t.name).length),
        glass: f.claim.lines.filter(l => l.text.startsWith('Suits You window')).length,
        driving: !!f.foot?.drive.car || !!f.foot?.drive.busy, handle: document.querySelector('.car-handle').checkVisibility(),
        sight: document.querySelector('.hook-sight').checkVisibility(), keys: document.querySelector('.hud .keys').textContent,
        labels: [...document.querySelectorAll('.thumb')].filter(b => b.checkVisibility()).map(b => b.textContent),
      }
    }
    window.hookTest = { start, read, tick, aim, pad, g }
  }, hz)
  const start = (x = 3, z = 32, yaw = Math.PI, device = 'keys') =>
    page.evaluate(args => hookTest.start(...args), [x, z, yaw, device])
  const wait = seconds => page.evaluate(s => {
    hookTest.tick(s)
    return hookTest.read()
  }, seconds)
  const press = async (key, seconds) => {
    await page.keyboard.press(key)
    return wait(seconds)
  }
  const aim = (x, y, z) => page.evaluate(args => {
    hookTest.aim(...args)
    return hookTest.read()
  }, [x, y, z])
  const shot = async name => {
    if (!process.env.OUT) return
    await page.evaluate(() => clod.step(0))
    await painted(page)
    await page.screenshot({ path: process.env.OUT + '/hook-' + name + '.png' })
  }

  // The first E starts confirming a car. Changing tools must retire that choice.
  assert.ok((await press('e')).handle)
  const equipped = await press('z', .1)
  assert.ok(!equipped.handle && equipped.sight && equipped.keys.includes('Pin'), JSON.stringify(equipped))
  await aim(0, 13.9, 47)
  const casting = await press('e')
  assert.equal(casting.mode, 'cast')
  const cancel = await press('q', .33)
  assert.ok(cancel.mode === 'aim' && !cancel.pin && !cancel.driving && !cancel.count)
  assert.ok(!(await press('z')).sight)
  assert.ok((await press('e', .12)).handle, 'the hook left a car confirmation pending')

  const high = async () => {
    await start()
    await press('z', .1)
    const target = await aim(3.85, 14.19, 47)
    assert.ok(target.ready && target.label.startsWith('Ledge'), JSON.stringify(target))
  }
  await high()
  await shot('aim')
  const rise = await press('q', .62)
  assert.ok(rise.mode === 'pull' && rise.at[1] > 3 && !rise.grounded && rise.v[1] > 8, JSON.stringify(rise))
  await shot('pull')
  const radius = (await press('e', .19)).taut
  await page.keyboard.down('d')
  const swing = await wait(.48)
  await page.keyboard.up('d')
  assert.ok(swing.mode === 'swing' && swing.v[0] < -4 && swing.taut < radius + .12, JSON.stringify(swing))
  await shot('swing')
  assert.equal((await press('e')).mode, 'pull')
  const landed = await wait(2.62)
  assert.ok(landed.grounded && landed.floor === 'Clod Mutual HQ' && landed.at[1] > 15.8 && landed.mode === 'aim', JSON.stringify(landed))
  await shot('roof')

  await high()
  await press('q', .6)
  await press('e', .22)
  await page.keyboard.down('d')
  const arc = await wait(.36)
  await page.keyboard.up('d')
  const jump = await press('Space')
  assert.ok(jump.mode === 'aim' && jump.v[1] > 5 && jump.v[0] < -2 && Math.abs(jump.v[0] - arc.v[0]) < .4, JSON.stringify(jump))

  await start(0, 27)
  await press('z', .1)
  await aim(0, .85, 47)
  const low = await press('q', 2.4)
  assert.ok(low.grounded && low.mode === 'aim' && low.at[2] > 45 && low.at[2] < 47 && !low.label.includes('snap'), JSON.stringify(low))

  await start(3, 32, Math.PI / 2)
  await press('z', .12)
  const window = await aim(9, 1.68, 32)
  assert.ok(window.ready && window.label.includes('Glass'), JSON.stringify(window))
  const broken = await press('q', .37)
  assert.ok(broken.mode === 'aim' && broken.glass === 1 && broken.at[0] < 3.1)

  // Step out beside the tram as it passes. A light load shouldn't
  // wrench it off the rails or leave the player at the original stop.
  const tram = () => page.evaluate(() => {
    const t = hookTest.g.town.movers.tram
    return { x: t.body.translation().x, speed: t.before.x, onRails: t.body.isKinematic() && t.state === 'home' }
  })
  const passing = await tram()
  await start(passing.x + Math.sign(passing.speed) * 5, -4.7, 0)
  await press('z', .15)
  const moving = await tram()
  assert.equal((await aim(moving.x, 2.62, -6.85)).target, 'The number 9 tram')
  const ride = await press('q', .86)
  const stop = await tram()
  assert.ok(ride.mode === 'pull' && stop.onRails && Math.abs(stop.x - moving.x) > 5 &&
    Math.abs(ride.v[0] - stop.speed) < .3 && ride.at[1] > 2, JSON.stringify({ ride, stop }))
  await shot('tram')
  assert.equal((await press('q')).mode, 'aim')

  const pad = (i, time = .09, after = .07) => page.evaluate(([i, time, after]) => {
    const { pad, tick, read } = hookTest
    pad.buttons[i] = { pressed: true, value: 1 }
    tick(time)
    pad.buttons[i] = { pressed: false, value: 0 }
    tick(after)
    return read()
  }, [i, time, after])
  await start(3, 32, Math.PI, 'pad')
  assert.ok(!(await pad(12, .45)).sight, 'holding Up for a pose equipped the hook')
  assert.ok((await pad(12)).keys.includes('LB'))
  await aim(3.85, 14.19, 47)
  assert.equal((await pad(4, .09, .47)).mode, 'pull')
  assert.equal((await pad(1)).mode, 'swing')
  assert.equal((await pad(4)).mode, 'aim')
  assert.ok(!(await pad(12)).sight)

  // The first click captures the pointer. The next one actually fires.
  await high()
  await page.evaluate(() => clod.input.unlock())
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.mouse.click(510, 295)
  await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 4000 })
  assert.equal((await wait(.28)).mode, 'aim')
  await page.mouse.click(510, 295)
  assert.equal((await wait(.43)).mode, 'pull')
  await page.mouse.click(510, 295, { button: 'right' })
  assert.equal((await wait(.1)).mode, 'swing')
  await page.mouse.click(510, 295)
  assert.equal((await wait(.05)).mode, 'aim')

  await start(0, 27, Math.PI, 'touch')
  const touch = async (name, time = .1) => {
    await page.locator('.thumb.' + name).tap({ timeout: 4500 })
    return wait(time)
  }
  const layout = async (width, height) => {
    await page.setViewportSize({ width, height })
    await painted(page)
    const state = await wait(.08)
    const conflicts = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.thumb, .stick.rest, .pocket-map, .hook-sight')].filter(b => b.checkVisibility())
      return all.filter(b => b.matches('.thumb.hook, .thumb.kick, .thumb.board, .thumb.smack')).flatMap(b => {
        const r = b.getBoundingClientRect()
        if (r.width < 44 || r.height < 44 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) return [b.textContent]
        return all.filter(e => {
          const s = e.getBoundingClientRect()
          return e !== b && s.left < r.right && s.right > r.left && s.top < r.bottom && s.bottom > r.top
        }).map(e => b.textContent + ' overlaps ' + e.className)
      })
    })
    assert.deepEqual(conflicts, [], width + ' × ' + height)
    return state
  }
  assert.ok((await layout(320, 568)).labels.includes('Hook'))
  const open = await touch('hook')
  assert.ok(open.labels.includes('Pull') && open.labels.includes('Pin') && !open.labels.includes('Cut'))
  await layout(568, 320)
  assert.equal((await aim(-4, .84, 36)).target, 'Tourer')
  const pin = await touch('board', .25)
  assert.ok(pin.pin === 'Tourer' && pin.labels.includes('Link') && !pin.ready && !pin.count && !pin.credit.some(Boolean), JSON.stringify(pin))
  assert.equal((await touch('board')).count, 0, 'tried to link the car to itself')
  assert.equal((await aim(4, .8, 38)).target, 'Family hatchback')
  await shot('pin')
  const pair = await touch('board', .34)
  assert.ok(pair.count === 1 && pair.labels.includes('Cut') && pair.credit.every(Boolean), JSON.stringify(pair))
  await shot('tether')
  await layout(320, 568)
  const stowed = await touch('hook', .63)
  assert.ok(!stowed.sight && stowed.count === 1 && stowed.x[0] > -3 && stowed.x[1] < 3 && !stowed.labels.includes('Cut'), JSON.stringify(stowed))
  assert.deepEqual(stowed.paid, [1, 1])
  await touch('hook')
  assert.equal((await touch('kick')).count, 0)
  await touch('hook')
  await page.setViewportSize({ width: 1064, height: 611 })
  await high()
  await press('q', .56)
  await page.evaluate(() => {
    const f = hookTest.g.state.fling
    f.slap('A right hook', new clod.THREE.Vector3(1, 0, 0), false)
    if (f.hook.active || f.hook.winch) throw Error('Still on the line after a fall')
  })
  assert.ok(!(await wait(.1)).sight)

  // Board from the quay and hook the starboard rail while under way.
  // Kicking off sideways must preserve the speed along the channel.
  await start(0, -154, 0)
  await page.keyboard.down('w')
  await wait(152 / 60)
  await page.keyboard.up('w')
  await wait(227 / 60)
  await press('z', .15)
  const ferry = () => page.evaluate(() => {
    const { boat } = hookTest.g.town.harbour.ferry
    const { y, z } = boat.body.translation()
    return { y, z, name: boat.name, speed: boat.before.z }
  })
  const boat = await ferry()
  assert.equal((await aim(1.61, boat.y + .64, boat.z)).target, boat.name)
  assert.equal((await press('q', .1)).mode, 'pull')
  const aboard = await press('e', .22)
  const deck = await ferry()
  assert.ok(aboard.mode === 'swing' && aboard.floor === deck.name && deck.speed < -4, JSON.stringify({ aboard, deck }))
  const leap = await press('Space', .05)
  assert.ok(!leap.grounded && leap.v[1] > 4 && Math.abs(leap.v[2] - deck.speed) < .25, JSON.stringify({ leap, deck }))
  assert.deepEqual(errors, [])
  console.log('PASS', hz, 'Hz — climb, swing, release, low wall, glass, tram, two cars, cut, fall, ferry, keys, mouse, pad and touch')
} finally { await browser.close() }
