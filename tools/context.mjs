// Follow controls through real transitions, including frames without a usable hand.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 568, height: 320 })
try {
  const result = await page.evaluate(() => {
    const { game, input, step, save, THREE } = clod
    const tick = (n = 1) => step(n, 1 / 60, false)
    const tap = code => { input.press(code); input.release(code); tick() }
    const visible = query => [...document.querySelectorAll(query)].filter(el => el.checkVisibility({ opacityProperty: true }))
    const buttons = () => visible('.thumb').map(b => b.textContent)
    const no = (...actions) => {
      if (buttons().some(label => actions.includes(label))) throw Error('unexpected action in ' + buttons())
    }
    const has = (...actions) => {
      for (const label of actions) if (!buttons().includes(label)) throw Error('missing ' + label + ' in ' + buttons())
    }
    const expect = (selector, on) => {
      if (!!visible(selector).length !== on) throw Error(selector + ' should be ' + (on ? 'shown' : 'hidden') + ' in ' + game.moment?.kind)
    }
    const start = mode => {
      bot.clean()
      input.flush()
      input.use('touch')
      game.play(mode)
      game.town.life.traffic.most = 0
      for (const d of game.town.life.traffic.drivers) d.car.leave()
      tick(18)
    }
    start('single')
    has('Get off', 'Pull')
    no('Think again', 'Gas', 'Exit')
    expect('.meter', false)
    input.press('Pull')
    tick(12)
    has('Think again', 'Let go')
    no('Get off', 'Pull')
    expect('.meter.pull', true)
    tap('KeyC')
    input.release('Pull')
    tick()
    expect('.meter', false)
    bot.fling()
    tick(2)
    has('Flop', 'Grab', 'Pose', 'Finish')
    no('Tantrum', 'Get in', 'Gas')
    bot.last.nerve = 7
    tick()
    has('Grab')
    no('Flop')
    bot.last.nerve = 0
    tick()
    no('Flop', 'Grab')
    expect('.street, .dials', false)

    start('roam')
    has('Get in', 'Jump', 'Smack')
    no('Gas', 'Rear', 'View', 'Horn', 'Brake', 'Exit')
    save.settings.hints = false
    tick()
    expect('.stick.rest', false)
    has('Get in', 'Jump', 'Smack')
    tap('TouchUse')
    expect('.car-handle', true)
    tap('TouchUse')
    expect('.thumb:not(.stop), .dials, .car-handle', false)
    bot.transfer(true)
    tick()
    has('Exit', 'Gas', 'Brake', 'Horn', 'Rear', 'View', 'Seat')
    const seat = visible('.car-part')[0].getBoundingClientRect()
    for (const b of visible('.thumb:not(.car-part)')) {
      const r = b.getBoundingClientRect()
      if (seat.left < r.right && seat.right > r.left && seat.top < r.bottom && seat.bottom > r.top) throw Error('Seat covers ' + b.textContent)
    }
    no('Flop', 'Smack', 'Jump', 'Open', 'Get in')
    expect('.dials', true)
    expect('.stick.rest', false)
    save.settings.hints = true
    input.use('keys')
    tick()
    expect('.hud .keys kbd', true)
    tick(320)
    expect('.hud .keys kbd', false)
    expect('.street', true)
    input.use('touch')
    tap('TouchUse')
    expect('.car-handle', true)
    tap('TouchUse')
    expect('.thumb:not(.stop), .car-handle, .dials', false)
    bot.transfer(false)
    tick()
    expect('.dials, .thumb.lights, .thumb.gas', false)

    const door = game.town.buildings[4].shell.doors.find(d => d.outside).thing
    const way = new THREE.Vector3(0, 0, -1).applyQuaternion(door.home.q)
    const at = door.home.p.clone().setY(.76).addScaledVector(way, -1.03)
    game.stroll(at, Math.atan2(way.x, -way.z), false, () => {})
    tick(26)
    has('Open', 'Smack')
    no('Get in', 'Exit')
    tap('TouchUse')
    tick(24)
    if (!game.state.fling.foot.doorway.busy) throw Error('missed door swing')
    expect('.thumb:not(.stop)', false)
    tick(60)
    has('Close', 'Smack')
    input.use('keys')
    game.stroll(new THREE.Vector3(0, .02, 20), 0, false, () => {})
    tick(14)
    expect('.tally', true)
    expect('.hud .keys kbd', true)
    tick(320)
    expect('.tally, .hud .keys kbd', false)
    expect('.claim-slip', true)
    expect('.street', true)

    // Follow an entrance across the camera edge. Its marker must never
    // reserve space in the column holding the total and the directions.
    // Stand on the bakery pavement. In the middle of the road the route
    // can still point to a detour, so the door pin is correctly hidden.
    const bakery = game.guide.addresses.find(a => a.name === 'Crumbs')
    game.stroll(new THREE.Vector3(bakery.front.x + 2.3, .2, bakery.front.z - 3.4), 0, false, () => {})
    tick(18)
    game.guide.pin(bakery)
    tick(4)
    const total = () => document.querySelector('.claim-slip').getBoundingClientRect().top
    game.hud.follow(0, () => null)
    expect('.door-pin', false)
    const before = total()
    game.hud.follow(0, () => ({ x: 277, y: 138 }))
    expect('.door-pin', true)
    const marker = document.querySelector('.door-pin'), rect = marker.getBoundingClientRect()
    if (total() !== before || getComputedStyle(marker).position !== 'absolute' ||
        Math.abs(rect.left + rect.width / 2 - 277) > 1 || Math.abs(rect.bottom - 138) > 1 ||
        getComputedStyle(marker, '::before').content === 'none') throw Error('the entrance pin shifted the HUD or missed the lintel')
    game.guide.pin(null)
    tick()
    expect('.door-pin', false)
    return game.moment.kind
  })
  assert.equal(result, 'foot')
  assert.deepEqual(errors, [])
  console.log('PASS sling, exhausted nerve, vehicle doors, lessons, hints off, building handles, location timeout, entrance pin')
} finally { await browser.close() }
