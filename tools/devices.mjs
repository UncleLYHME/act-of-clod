// Plays a fling from the title screen with only a controller, and again with only fingers. node tools/devices.mjs [keys|pad|touch|upright]
import { launch, ready } from './browser.mjs'

const need = (ok, what) => { if (!ok) throw new Error(`expected ${what}`) }
async function start(browser, o) {
  const context = await browser.newContext(o), page = await context.newPage(), errors = []
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    // plugged in as soon as somebody presses something, like a real one
    window.pad = { connected: true, mapping: 'standard', id: 'Test pad', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    navigator.getGamepads = () => (window.padOn ? [window.pad] : [])
    // and a browser extension that steps in whenever something is added to the page, and cannot take a string. There is one like this on a real phone
    for (const [on, name] of [[Element.prototype, 'append'], [Element.prototype, 'prepend'], [Node.prototype, 'appendChild'], [Node.prototype, 'insertBefore']]) on[name] = new Proxy(on[name], { apply: (f, self, args) => { args[0].nodeName.toLowerCase(); return Reflect.apply(f, self, args) } })
  })
  await ready(page, '?manual&q=low&blank', errors)
  const step = (n = 2, draw = false) => page.evaluate(([n, draw]) => { clod.step(n, 1 / 60, false); if (draw) clod.step(1); return { kind: clod.game.state.kind, pull: clod.game.sling.pull, yaw: clod.game.sling.yaw, focus: document.activeElement?.textContent, title: document.querySelector('.sheet h2')?.textContent } }, [n, draw])
  const shot = async (name) => { await step(1, true); await page.waitForTimeout(350); await page.screenshot({ path: `${process.env.OUT ?? 'shots'}/${name}.png` }) }
  return { page, errors, step, shot, context }
}

const lit = (page) => page.evaluate("[...document.querySelectorAll('.part.lit')].map((e) => e.dataset.in).join()"), says = (page) => page.evaluate("document.querySelector('.says')?.textContent")
/** Check DOM codes, including alternatives that the pictured keyboard groups together. */
async function bindings(page) {
  const read = () => page.evaluate(() => clod.input.read(1 / 60))
  const keys = [
    ['w ArrowUp', 'y', 1], ['s ArrowDown', 'y', -1], ['a ArrowLeft', 'x', -1], ['d ArrowRight', 'x', 1],
    ['i', 'lookY', -1], ['k', 'lookY', 1], ['j', 'lookX', -1], ['l', 'lookX', 1],
    ['ShiftLeft ShiftRight', 'grab'], ['Space', 'flop'], ['c', 'cancel'], ['f', 'tantrum'],
    ['m', 'map'], ['Enter e', 'file'], ['p Escape', 'pause'], ['r', 'retry'],
    ['1', 'stunt', 0], ['2', 'stunt', 1], ['3', 'stunt', 2], ['4', 'stunt', 3],
  ]
  const still = await read()
  for (const [options, action, wanted = true] of keys) for (const key of options.split(' ')) {
    await page.keyboard.down(key)
    const down = await read(), held = await read()
    await page.keyboard.up(key)
    const released = await read()
    const result = action.startsWith('look') ? Math.sign(down[action]) : down[action]
    need(result === wanted && released[action] === still[action], key + ' to press and release ' + action)
    if (key === 'Space') need(held.pull && !held.flop && !released.pull, 'one jump per press, steady braking while held')
    if (wanted === true && action !== 'grab') need(!held[action], key + ' to trigger only once')
  }
}

// A small WebKit window can capture the mouse while it is still outside.
// It sends the same correction every frame, even with the mouse at rest.
async function pointerLock(page) {
  const [drift, aim, adjusted, across, combined, drag] = await page.evaluate(() => {
    const { input } = clod
    input.read(1 / 60)
    const move = (clientX, clientY, movementX, movementY, buttons = 0) => {
      window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX, clientY, movementX, movementY, buttons }))
    }
    const read = () => {
      const c = input.read(1 / 60)
      return [c.lookX, c.lookY]
    }
    const x = innerWidth + 100, y = innerHeight + 69
    let locked = true
    Object.defineProperty(input, 'locked', { configurable: true, get: () => locked })
    try {
      for (let n = 0; n < 6; n++) {
        move(40, y, 0, -70)
        move(x, y, -101, -70)
        move(-17, 30, 17, 0)
      }
      const still = read()
      move(200, 100, -101, -70)
      const aim = read()
      move(x, y, 17, -13)
      const adjusted = read()
      move(40, y, -101, -70)
      const across = read()
      move(x, y, -143, -83)
      const combined = read()
      locked = false
      move(x, y, -101, -70, 1)
      return [still, aim, adjusted, across, combined, read()]
    } finally { delete input.locked }
  })
  need(drift.every(n => n === 0), 'no turn from an offscreen lock correction, got ' + drift)
  need(aim.every(n => n < 0) && adjusted[0] > 0 && adjusted[1] < 0, 'genuine mouse motion under pointer lock')
  need(across[0] === aim[0] && across[1] === 0, 'a horizontal turn with no vertical drift, got ' + across)
  need(Math.abs(combined[0] / aim[0] - 42 / 101) < .001 && combined[1] === adjusted[1], 'only motion beyond the correction, got ' + combined)
  need(String(aim) === String(drag), 'a drag without pointer lock to keep turning')
}

/** Work the street lever through the actual DOM, pad or touch events.
 * Closing again without entering should leave the visit unclaimed. */
async function frontDoor({ page, step, shot }, device, open, close = open) {
  await page.evaluate(() => {
    const { game: g, THREE: T, step } = clod
    bot.clean()
    g.play('single')
    step(4, 1 / 60, false)
    const door = g.town.buildings[4].shell.doors.find(d => d.outside).thing
    const way = new T.Vector3(0, 0, -1).applyQuaternion(door.home.q)
    const start = door.home.p.clone().setY(.76).addScaledVector(way, -1.03)
    g.stroll(start, Math.atan2(way.x, -way.z), false, () => {})
  })
  const offered = async action => {
    need(await page.evaluate(() => clod.game.moment?.car) === action, device + ' to offer ' + action)
    if (device === 'touch' || device === 'upright') {
      const button = page.locator('.thumb.board')
      need(await button.isVisible() && await button.innerText() === action, 'touch label ' + action)
    }
  }
  await step(26)
  await offered('Open')
  await open()
  await step(27)
  need(await page.evaluate(() => clod.game.ragdoll.reach?.curl === 1), device + ' to grasp the lever')
  await shot(device + '-handle')
  await step(56)
  await offered('Close')
  await close()
  need(await page.evaluate(() => clod.game.state.fling.foot.doorway.busy), device + ' to reach back')
  await step(131)
  need(await page.evaluate(() => {
    const g = clod.game, d = g.town.buildings[4].shell.doors.find(d => d.outside).thing
    return !d.stirred && !g.town.doors.swing(d) && !g.guide.inside && !g.state.fling.claim.total
  }), 'a quiet close')
  // The return stroke ends just beyond reach on this wide door.
  await page.evaluate(() => {
    const { input, step, game } = clod
    input.press('KeyW')
    for (let i = 0; i < 30 && game.moment.car !== 'Open'; i++) step(1, 1 / 60, false)
    input.release('KeyW')
  })
  await offered('Open')
}

const runs = {
  async keys(browser) {
    const t = await start(browser, { viewport: { width: 1280, height: 720 } }), { page, step, shot } = t
    const hit = async (k) => { await page.keyboard.press(k); return step() }, view = () => page.evaluate('JSON.stringify([clod.camera.position.toArray(), clod.game.ragdoll.position(new clod.THREE.Vector3()).toArray()])')
    await page.evaluate("bot.clean(); bot.fling({ yaw: 0.05, pitch: 0.45 }); clod.step(60, 1 / 60, false)")
    const before = await view()
    need((await hit('p')).title === 'On hold', 'P to pause')
    await step(500)
    const during = JSON.parse(await view()), was = JSON.parse(before)
    need(String(during[1]) === String(was[1]), 'nobody to fall while on hold')
    need(String(during[0]) !== String(was[0]), 'the camera to walk round')
    need(await page.evaluate("document.querySelector('.lcd output').textContent === '00:08'"), 'the clock to run')
    await shot('keys-hold')
    need((await hit('3')).title === 'Controls', '3 for the controls')
    for (const [key, id, does] of [['f', 'KeyF', 'tantrum'], ['q', 'KeyQ', 'smack'], ['Shift', 'ShiftLeft', 'grab'], ['r', 'KeyR', 'start again'], ['p', 'KeyP', 'pause'], ['j', 'KeyJ', 'look round'], ['g', 'KeyG', 'G does nothing']]) {
      await page.keyboard.down(key)
      await step(30)
      need(await lit(page) === id && (await says(page)).includes(does), `${key} to light up, got ${await lit(page)}: ${await says(page)}`)
      await page.keyboard.up(key)
      await step(30)
      need(await lit(page) === '', `${key} to go out`)
    }
    // point at every line with a mouse that never quite keeps still: that line lights, and no other
    for (const li of await page.locator('.uses li').all()) {
      await li.scrollIntoViewIfNeeded()
      const { x, y, width, height } = await li.boundingBox(), does = (await li.locator('span').innerText()), on = () => page.evaluate("[...document.querySelectorAll('.uses li.lit span')].map((e) => e.textContent).join()")
      for (const [across, n] of [[0.2, 1], [0.5, 1], [0.8, 40]]) {
        await page.mouse.move(x + width * across, y + height / 2)
        await step(n)
        need(await on() === does && await lit(page) !== '' && (await says(page)).includes(does.toLowerCase()), `only "${does}" to light up, got "${await on()}": ${await says(page)}`)
      }
    }
    await page.locator('.part[data-in=Space]').hover()
    await step(2)
    need(await lit(page) === 'Space' && (await says(page)).includes('flop'), 'the space bar to say what it does when pointed at')
    await page.mouse.move(2, 2)
    // it counts as moving for a moment of real time
    await page.waitForTimeout(200)
    await step(30)
    need(await lit(page) === '', 'the lights to go out when the mouse has gone')
    need((await step()).title === 'Controls', 'trying the keys out not to leave the page')
    need((await hit('Escape')).title === 'On hold', 'Esc to go back to the phone')
    need((await hit('4')).title === 'Settings', '4 for the settings')
    await hit('Escape')
    await page.keyboard.press('1')
    need(await view() === before, 'the camera to go back to where it was')
    need((await step()).title === undefined, '1 to carry on')
    await hit('p')
    need((await hit('2')).kind === 'aim', '2 to start again')
    const pitch = () => page.evaluate(() => clod.game.sling.pitch)
    const aim = await pitch()
    await page.keyboard.down('i'); await step(10); await page.keyboard.up('i')
    need(await pitch() > aim + 0.05, 'I to aim higher')
    await page.keyboard.down('k'); await step(10); await page.keyboard.up('k')
    need(Math.abs(await pitch() - aim) < 0.001, 'K to aim lower')
    await bindings(page)
    await pointerLock(page)
    need((await hit('p')).title === 'On hold', 'P to pause on the sling')
    await step(200)
    await shot('keys-hold-sling')
    need((await hit('5')).kind === 'menu', '5 to quit')
    await frontDoor(t, 'keys', () => hit('c'), async () => {
      await page.mouse.click(640, 360, { button: 'right' })
      await step()
    })
    return t
  },
  async pad(browser) {
    const t = await start(browser, { viewport: { width: 1280, height: 720 } }), { page, step, shot } = t
    const set = (i, on) => page.evaluate(([i, on]) => { window.padOn = true; Object.assign(window.pad.buttons[i], { pressed: on, value: on ? 1 : 0 }) }, [i, on])
    const stick = (...axes) => page.evaluate((a) => { window.pad.axes = a }, axes)
    const tap = async (i) => { await set(i, true); await step(); await set(i, false); return step() }
    // title: down to Settings, change something, back out
    await tap(13)
    need((await tap(13)).focus === 'Settings', 'the d-pad to reach Settings')
    need((await tap(0)).title === 'Settings', 'A to open Settings')
    await tap(12)
    need((await tap(1)).title === undefined, 'B to go back')
    await tap(0)
    need((await step()).title === 'Play', 'A to open Play')
    await tap(12)
    await tap(12)
    await tap(15)
    const time = await tap(15)
    await tap(0)
    need(await page.evaluate("clod.save.setup.time !== 'day' || clod.save.setup.weather !== 'clear'"), `the d-pad to reach the choices, got ${JSON.stringify(time)}`)
    await shot('pad-setup')
    // Start is the big red button, wherever the focus is. Held, so that it must not pull the sling by itself.
    await set(9, true)
    need((await step(4)).kind === 'aim', 'Start to start')
    await set(9, false)
    await stick(0, 0, 0.9, 0)
    need(Math.abs((await step(20)).yaw) > 0.05, 'the right stick to aim')
    await stick(0, 0, 0, 0)
    await set(7, true)
    need((await step(30)).pull > 0.3, 'RT to pull')
    await shot('pad-aim')
    await tap(1)
    need((await step(30)).pull < 0.1, 'B to let the tape down while RT is still held')
    await set(7, false)
    await step()
    await set(7, true)
    await step(60)
    await set(7, false)
    need((await step(2)).kind === 'flight', 'letting go of RT to fling')
    const nerve = await page.evaluate('clod.game.state.fling.nerve')
    await tap(0)
    need(await page.evaluate('clod.game.state.fling.nerve') < nerve, 'A to flop')
    await stick(-1, 0, 0, 0)
    await step(30)
    await shot('pad-flight')
    await stick(0, 0, 0, 0)
    need((await tap(9)).title === 'On hold', 'Start to pause')
    await tap(13)
    await tap(15)
    need((await tap(0)).title === 'Controls', 'the d-pad to reach the controls')
    for (const i of [0, 2, 3, 5, 7, 9, 12]) {
      await set(i, true)
      await step()
      need((await step()).title === 'Controls' && await lit(page) === `Pad${i}`, `button ${i} to light up and do nothing else, got ${await lit(page)}`)
      await set(i, false)
      await step(20)
    }
    await stick(0, 0, 0.8, 0)
    need((await step()) && await lit(page) === 'StickR', 'the right stick to light up')
    await stick(0, 0, 0, 0)
    await shot('pad-controls')
    need((await tap(1)).title === 'On hold', 'B to go back to the phone')
    need((await tap(9)).title === undefined, 'Start to carry on')
    await tap(2)
    need((await step(2)).kind === 'claim', 'X to finish')
    await tap(0)
    need((await step(2)).kind === 'claim', 'a late flop not to sign the form')
    await step(60)
    await tap(0)
    need((await step(2)).kind === 'aim', 'A to go again')
    // off, for a walk
    await tap(2)
    need(await page.evaluate('clod.game.state.fling?.foot != null'), 'X to get off the sling')
    const from = await page.evaluate('clod.game.walker.pos.z')
    await stick(0, -1, 0, 0)
    await step(28)
    need(await page.evaluate('clod.game.walker.pos.z') < from - 0.9, 'the left stick to walk')
    await shot('pad-foot')
    await stick(0, 0, 0, 0)
    await tap(4)
    await step(7)
    need(await page.evaluate('!!clod.game.state.fling.foot?.smack.reach'), 'LB to smack on foot')
    await step(21)
    // and back: the roof ends a step further on, and whoever jumps off it has a window to pay for
    await stick(0, 1, 0, 0)
    await step(28)
    await stick(0, 0, 0, 0)
    await tap(0)
    need(await page.evaluate('clod.game.walker.vel.y') > 2, 'A to jump')
    await step(70)
    await tap(2)
    const off = await step(2)
    need(off.kind === 'aim', `X to go back to the sling, not to ${off.kind}`)
    await page.evaluate("clod.game.town.life.wild = false; clod.game.toMenu(); clod.game.play('roam')")
    await step(10)
    need((await tap(8)).title === 'Field visits', 'the view button to open the map')
    await tap(12)
    await tap(0)
    need(await page.evaluate('!!clod.game.guide.target'), 'A to pin an address')
    await tap(1)
    need(await page.evaluate('!!clod.game.state.fling.foot?.drive.transfer?.approaching'), 'to be walking to the car door')
    await tap(4)
    need(await page.evaluate('!!clod.game.state.fling.foot?.drive.transfer && !clod.game.state.fling.foot.smack.reach'), 'LB to leave the car approach alone')
    await page.evaluate(() => bot.transfer(true))
    need(await page.evaluate('!!clod.game.state.fling.foot.drive.car'), 'B to board the car')
    await stick(0.4, -1, 0, 0)
    await step(24)
    need(await page.evaluate('clod.game.guide.speed > 8'), 'left stick to accelerate')
    await stick(0, 0, 0, 0)
    await set(0, true)
    await step(32)
    need(await page.evaluate("clod.game.guide.gear === 'Brake' && clod.game.guide.speed < 2"), 'A to brake')
    await set(0, false)
    await set(4, true)
    await step(4)
    need(await page.evaluate('clod.camera.position.z < clod.game.walker.pos.z'), 'LB to look back')
    await tap(5)
    need(await page.evaluate('clod.game.state.fling.foot.drive.horn > 0'), 'RB to sound the horn')
    await set(4, false)
    await set(7, true)
    await step(15)
    await set(7, false)
    need(await page.evaluate("clod.game.guide.gear === 'D' && clod.game.guide.speed > 5"), 'RT to drive')
    await set(6, true)
    await step(23)
    await set(6, false)
    need(await page.evaluate("clod.game.guide.gear === 'R' && clod.game.guide.speed > 4"), 'LT to brake and reverse')
    await set(0, true)
    await step(18)
    await set(0, false)
    await tap(1)
    await page.evaluate(() => bot.transfer(false))
    need(await page.evaluate('!clod.game.state.fling.foot.drive.car'), 'B to leave the car')
    await frontDoor(t, 'pad', () => tap(1))
    return t
  },
  touch: (browser) => thumbs(browser, { width: 844, height: 390 }, 'touch'),
  upright: (browser) => thumbs(browser, { width: 390, height: 844 }, 'upright'),
}
async function thumbs(browser, viewport, name) {
  const t = await start(browser, { viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), { page, step, shot } = t
  const cdp = await t.context.newCDPSession(page), points = new Map()
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points].map(([id, [x, y]]) => ({ id, x, y })) })
  const down = (id, x, y) => { points.set(id, [x, y]); return send('touchStart') }, move = (id, x, y) => { points.set(id, [x, y]); return send('touchMove') }, up = (id) => { points.delete(id); return send(points.size ? 'touchMove' : 'touchEnd') }
  const middle = async (q) => { const b = await page.locator(q).first().boundingBox(); if (!b) throw new Error(`no ${q}`); return [b.x + b.width / 2, b.y + b.height / 2] }
  const tap = async (q) => { await page.locator(q).first().scrollIntoViewIfNeeded(); await down(9, ...await middle(q)); await up(9); await page.waitForTimeout(60); return step() }
  need(await page.evaluate("document.documentElement.dataset.device === 'touch'"), 'a phone to be taken for one')
  await shot(`${name}-title`)
  await tap('.doors .main')
  await tap('[data-choice=night]')
  need(await page.evaluate("clod.save.setup.time === 'night'"), 'a tap to pick the night')
  await tap('[data-choice=day]')
  await shot(`${name}-setup`)
  const started = await tap('.setup-page .main')
  if (viewport.width < viewport.height) {
    need(started.kind === 'menu', 'to be asked to turn the phone first')
    await shot(`${name}-turn`)
    need((await tap('.turn .btn')).kind === 'aim', 'to be allowed to stay upright')
  } else need(started.kind === 'aim', 'a tap on Start to start')
  const [x, y] = await middle('.thumb.pull')
  await shot(`${name}-aim`)
  await down(1, x, y)
  await step(20)
  await move(1, x - 40, y - 10)
  const s = await step(30)
  need(s.pull > 0.4 && Math.abs(s.yaw) > 0.05, `one thumb to pull and aim, got ${JSON.stringify(s)}`)
  await shot(`${name}-pull`)
  await up(1)
  need((await step(2)).kind === 'flight', 'letting go to fling')
  await down(2, viewport.width * 0.2, viewport.height * 0.7)
  await move(2, viewport.width * 0.2 + 60, viewport.height * 0.7)
  await page.waitForFunction(() => clod.input.stick.x > .9)
  await step(10)
  need(await page.evaluate('clod.input.stick.x > 0.9'), 'the left thumb to steer')
  const nerve = await page.evaluate('clod.game.state.fling.nerve')
  // the other thumb at the same time
  await down(3, ...await middle('.thumb.flop'))
  await step(2)
  need(await page.evaluate('clod.game.state.fling.nerve') < nerve, 'Flop to flop while steering')
  await shot(`${name}-flight`)
  await up(3)
  await up(2)
  await step(2)
  need(await page.evaluate('clod.input.stick.x === 0'), 'the stick to spring back')
  need((await tap('.thumb.stop')).title === 'On hold', 'II to pause')
  await shot(`${name}-hold`)
  need((await tap('[data-digit="3"]')).title === 'Controls', 'a tap for the controls')
  await tap('[data-in=Smack]')
  need((await says(page)).includes('smack'), 'a tap on Smack to explain it')
  await tap('[data-in=Rage]')
  need((await says(page)).includes('tantrum'), 'a tap on the picture to explain it')
  await tap('[data-back]')
  await tap('.sheet .main')
  await tap('.thumb.finish')
  need((await step(2)).kind === 'claim', 'Finish to finish')
  await page.waitForTimeout(800)
  await shot(`${name}-claim`)
  need((await tap('.form footer .main')).kind === 'aim', 'a tap to go again')
  // off, for a walk: a little is a walk, all the way is a run
  await tap('.thumb.finish')
  need(await page.evaluate('clod.game.state.fling?.foot != null'), 'Get off to get off')
  await down(4, viewport.width * 0.2, viewport.height * 0.7)
  // CDP can acknowledge a move before the compositor sends the pointer
  // event. Keep the simulation paused until the game has this input.
  await move(4, viewport.width * 0.2, viewport.height * 0.7 - 26)
  await page.waitForFunction(() => Math.abs(clod.input.stick.y - .5) < .03)
  await step(12)
  const slow = await page.evaluate('Math.hypot(clod.game.walker.vel.x, clod.game.walker.vel.z)')
  await move(4, viewport.width * 0.2, viewport.height * 0.7 - 70)
  await page.waitForFunction(() => clod.input.stick.sprint > .8)
  await step(12)
  const fast = await page.evaluate('Math.hypot(clod.game.walker.vel.x, clod.game.walker.vel.z)')
  need(slow > 1.2 && slow < 4 && fast > 6, `the stick to walk and run, got ${slow.toFixed(1)} and ${fast.toFixed(1)}`)
  await up(4)
  await step(20)
  await shot(`${name}-foot`)
  await tap('.thumb.smack')
  await step(7)
  need(await page.evaluate('!!clod.game.state.fling.foot?.smack.reach'), 'Smack to swing on foot')
  await step(22)
  await tap('.thumb.flop')
  need(await page.evaluate('clod.game.walker.vel.y') > 2, 'Jump to jump')
  await step(70)
  need((await tap('.thumb.finish')).kind === 'aim', 'to go back to the sling')
  await page.evaluate('clod.game.toMenu(); clod.game.menus.shop(clod.save, "hat"); clod.step(60, 1 / 60, false); bot.pictures()')
  await shot(`${name}-store`)
  await page.evaluate('clod.game.browse(null); clod.game.town.life.wild = false; clod.game.toMenu()')
  await step(4)
  await tap('.doors .main')
  await tap('[data-choice=roam]')
  await tap('.setup-page .main')
  if (await page.locator('.turn .btn').count()) await tap('.turn .btn')
  await step(6)
  await tap('.thumb.stop')
  await tap('[data-digit="6"]')
  await shot(`${name}-map`)
  await tap('.directory button')
  need(await page.evaluate('!!clod.game.guide.target'), 'a tap to pin an address')
  await down(5, viewport.width * 0.2, viewport.height * 0.74)
  await tap('.thumb.board')
  need(await page.locator('.stick:not(.rest)').isVisible(), 'the held stick to stay visible while boarding')
  await page.evaluate(() => bot.transfer(true))
  need(await page.evaluate('!!clod.game.state.fling.foot.drive.car'), 'Drive to board')
  need(await page.locator('.thumb.smack').isHidden(), 'no Smack button at the wheel')
  await move(5, viewport.width * 0.2, viewport.height * 0.74 - 68)
  await page.waitForFunction(() => clod.input.stick.y > .97)
  await step(24)
  need(await page.evaluate('clod.game.guide.speed > 4'), 'the left thumb to accelerate')
  await down(6, ...await middle('.thumb.flop'))
  await step(35)
  need(await page.evaluate("clod.game.guide.gear === 'Brake' && clod.game.guide.speed < 2"), 'Brake to stop with the stick held')
  await shot(`${name}-brake`)
  await up(5)
  await up(6)
  await down(7, ...await middle('.thumb.pose'))
  await step(3)
  need(await page.evaluate('clod.camera.position.z < clod.game.walker.pos.z'), 'Rear to look back')
  await shot(`${name}-rear`)
  await up(7)
  await tap('.thumb.rage')
  need(await page.evaluate('clod.game.state.fling.foot.drive.horn > 0'), 'Horn to honk')
  await tap('.thumb.board')
  await page.evaluate(() => bot.transfer(false))
  need(await page.evaluate('!clod.game.state.fling.foot.drive.car'), 'Exit to get out')
  // Use the pavement for the longer test. Running any further on the roof
  // above would have taken us over the edge before testing Jump.
  await step(10)
  await down(8, viewport.width * 0.2, viewport.height * 0.7)
  // The exit camera looks at the latch. Walking into the car should
  // meet the bodywork, then backing up should clear it on the first step.
  await move(8, viewport.width * .2, viewport.height * .7 - 52)
  await page.waitForFunction(() => clod.input.stick.y > .97)
  await step(12)
  need(await page.evaluate(() => {
    const { walker: w, physics } = clod.game
    return Array.from({ length: w.legs.numComputedCollisions() }, (_, n) =>
      physics.ownerOf(w.legs.computedCollision(n)?.collider)?.thing?.spec.axles).some(Boolean)
  }), 'to bump into the parked car')
  await up(8)
  await step(8)
  await down(8, viewport.width * .2, viewport.height * .56)
  // A few pixels either side of the rim should no longer double the speed.
  for (const reach of [48, 52, 56]) {
    await move(8, viewport.width * 0.2, viewport.height * .56 + reach)
    await page.waitForFunction(n => Math.abs(clod.input.stick.y + Math.min(1, n / 52)) < 0.03 &&
      Math.abs(clod.input.stick.sprint - Math.max(0, n - 52) / 20) < 0.03, reach, { timeout: 2500 })
    await step(8)
    const speed = await page.evaluate('Math.hypot(clod.game.walker.vel.x, clod.game.walker.vel.z)')
    need(speed > 3 && speed < 5.15, 'a controlled approach to a door, got ' + speed)
  }
  await up(8)
  await frontDoor(t, name, () => tap('.thumb.board'))
  return t
}

const want = process.argv.slice(2), unknown = want.filter((n) => !(n in runs))
// nothing played is not a pass
if (unknown.length) {
  console.error(`No ${unknown.join(' or ')}. There is ${Object.keys(runs).join(', ')}`)
  process.exit(2)
}
await Promise.all(Object.entries(runs).filter(([n]) => !want.length || want.includes(n)).map(async ([name, run]) => {
  let browser
  try {
    browser = await launch()
    const t = await run(browser)
    need(t.errors.length === 0, `no errors, got ${t.errors.join(' | ')}`)
    console.log('PASS', name)
  } catch (e) {
    console.log('FAIL', name, e.message)
    process.exitCode = 1
  } finally {
    // its place is for the next one, whatever happened
    await browser?.close()
  }
}))
process.exit()
