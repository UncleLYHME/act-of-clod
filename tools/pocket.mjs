// Open the existing map with a thumb. A drag over the same pixels still steers.
import assert from 'node:assert/strict'
import { launch, painted, ready } from './browser.mjs'

const browser = await launch()
try {
  for (const [width, height] of [[320, 568], [568, 320], [844, 390]]) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true })
    const p = await context.newPage(), errors = []
    p.on('pageerror', err => errors.push(err.message))
    await ready(p, '?manual&q=low&blank', errors)
    p.setDefaultTimeout(6000)
    const step = (n = 2) => p.evaluate(n => clod.step(n, 1 / 60, false), n)
    const cdp = await context.newCDPSession(p)
    const map = p.locator('.street canvas')
    const atlas = p.locator('.atlas')
    const send = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
    const centre = async () => {
      const r = await map.boundingBox()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    const tap = async () => {
      const { x, y } = await centre()
      await p.touchscreen.tap(x, y)
      await step()
      assert.ok(await atlas.isVisible(), 'tap the small map to open the directory')
      assert.ok(await p.locator('.touch').isHidden())
    }
    const back = async () => {
      await atlas.locator('[data-back]').tap()
      await step()
      assert.ok(await atlas.isHidden())
      assert.ok(await p.locator('.touch').isVisible())
    }

    await p.evaluate(() => {
      bot.clean()
      clod.game.play('roam')
      clod.step(26, 1 / 60, false)
    })
    const visible = selector => p.locator(selector).filter({ visible: true }).count()
    const driving = '.thumb.gas, .thumb.lights, .dials'
    assert.equal(await visible(driving), 0, 'parked car offered the driving controls')
    assert.equal(await visible('.stick.rest'), 1)
    assert.equal(await p.locator('.thumb.board').innerText(), 'Get in')
    await tap()
    await atlas.getByRole('button', { name: 'Places', exact: true }).tap()
    await atlas.getByRole('button', { name: /^Bouncy castle/ }).tap()
    await step()
    assert.equal(await p.evaluate(() => clod.game.guide.target?.symbol), 'castle')

    // Starting on the map and returning to it must never fire a tap.
    const at = await centre()
    await send('touchStart', at)
    await send('touchMove', { x: at.x + 63, y: at.y })
    await p.waitForFunction(() => clod.input.stick.x > .95)
    await send('touchMove', at)
    await p.waitForFunction(() => Math.abs(clod.input.stick.x) < .1)
    await send('touchEnd')
    await step()
    assert.ok(await atlas.isHidden())
    assert.equal(await visible('.stick.rest'), 0, 'walking lesson stayed up after a full drag')
    await send('touchStart', at)
    await send('touchCancel')
    await step()
    assert.ok(await atlas.isHidden())
    assert.deepEqual(await p.evaluate(() => clod.input.stick), { x: 0, y: 0, sprint: 0 })
    await send('touchStart', at)
    await send('touchMove', { x: at.x - 3, y: at.y + 4 })
    await step(4)
    assert.deepEqual(await p.evaluate(() => clod.input.stick), { x: 0, y: 0, sprint: 0 })
    await send('touchEnd')
    await step()
    await back()

    assert.equal(await p.locator('.thumb.board svg').count(), 1, 'vehicle action needs a car icon')
    const handle = p.getByRole('button', { name: 'Get in', exact: true })
    const door = await handle.boundingBox()
    await send('touchStart', { x: door.x + door.width / 2, y: door.y + door.height / 2 })
    await step()
    assert.ok(await p.locator('.car-handle').isVisible())
    await send('touchCancel')
    await p.waitForFunction(() => !document.querySelector('.thumb.board.on'))
    await step()
    assert.ok(await p.locator('.car-handle').isHidden(), 'cancelled touch left a door request')
    await handle.tap()
    await step()
    assert.ok(await p.locator('.car-handle').isVisible(), 'cancelled touch counted as a first tap')
    await handle.tap()
    await step()
    assert.equal(await p.evaluate(() => clod.game.moment.kind), 'boarding')
    assert.equal(await visible('.thumb:not(.stop), .dials, .car-handle'), 0, 'actions during transfer')
    await p.evaluate(() => bot.transfer(true))
    await step(15)
    assert.ok(await p.evaluate(() => !!clod.game.state.fling.foot.drive.car && !clod.game.rig.driverView.active))
    assert.equal(await visible(driving), 3)
    assert.equal(await p.locator('.thumb.board').innerText(), 'Exit')
    assert.equal(await visible('.stick.rest'), 1, 'driving needs its own steering lesson')
    await p.locator('.thumb.smack').tap()
    await step(15)
    const clearance = () => p.evaluate(() => {
      const { game: g, camera, THREE, step } = clod
      if (!g.rig.driverView.active) throw Error('no view of the wheel')
      step(1)
      // Make room for a large payout alongside the four top-row keys.
      const total = g.hud.total
      const before = total.textContent
      total.classList.add('large')
      total.textContent = '$8,888,888'
      if (total.scrollWidth > total.clientWidth + 1) throw Error('clipped payout')
      const slip = total.parentElement.getBoundingClientRect()
      for (const b of document.querySelectorAll('.thumb:not([hidden])')) {
        const r = b.getBoundingClientRect()
        if (r.top < slip.bottom && r.left < slip.right) throw Error('payout under ' + b.textContent)
      }
      total.textContent = before
      total.classList.remove('large')
      const { car } = g.state.fling.foot.drive
      const { button, instruments } = g.town.site.cabins.rigs.get(car).dashboard
      return Math.min(...[button, instruments.speed].map(part => {
        const point = part.getWorldPosition(new THREE.Vector3()).project(camera)
        const x = (.5 + point.x * .5) * innerWidth, y = (.5 - point.y * .5) * innerHeight
        return Math.min(x, innerWidth - x, y, innerHeight - y, ...[...document.querySelectorAll('.thumb:not([hidden]), .stick.rest')].map(b => {
          const r = b.getBoundingClientRect()
          return Math.hypot(Math.max(0, r.left - x, x - r.right), Math.max(0, r.top - y, y - r.bottom))
        }))
      }))
    })
    const sizes = width === 320 ? [[320, 480], [360, 640], [375, 667], [390, 844], [width, height]] : [[width, height]]
    for (const [w, h] of sizes) {
      if (width === 320) { await p.setViewportSize({ width: w, height: h }); await painted(p) }
      const gap = await clearance()
      assert.ok(gap > 24, 'only ' + gap.toFixed(1) + 'px to the wheel or speedometer at ' + w + '×' + h)
    }
    // A second finger can open the map without releasing the wheel first.
    const steering = { id: 1, x: width * .21, y: height * .74 }
    await send('touchStart', steering)
    await p.waitForFunction(() => !document.querySelector('.stick:not(.rest)').hidden)
    assert.equal(await visible('.stick.rest'), 0, 'steering lesson stayed under a moving thumb')
    steering.x += 45
    await send('touchMove', steering)
    await p.waitForFunction(() => clod.input.stick.x > .8)
    const finger = { id: 2, ...await centre() }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [steering, finger] })
    await step()
    assert.ok(await p.evaluate(() => clod.input.stick.x > .8))
    await send('touchEnd')
    await step()
    assert.ok(await atlas.isVisible(), 'second finger to open map while steering')
    assert.deepEqual(await p.evaluate(() => clod.input.stick), { x: 0, y: 0, sprint: 0 })
    assert.equal(await atlas.locator('[aria-pressed="true"] span').innerText(), 'Bouncy castle')
    await back()

    // A separate pedal lets the steering thumb wander downwards without
    // reversing as soon as the driver coasts. A fresh drag can still reverse.
    const pedal = await p.locator('.thumb.gas').boundingBox()
    const gas = { id: 3, x: pedal.x + pedal.width / 2, y: pedal.y + pedal.height / 2 }
    const turn = { id: 4, x: width * .2, y: height * .61 }
    await send('touchStart', gas)
    const stray = { ...gas, id: 5, x: gas.x + 8 }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas, stray] })
    await send('touchEnd', stray)
    await step()
    assert.equal(await p.evaluate(() => clod.game.state.fling.foot.drive.gas), 1, 'second finger released the first')
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas, turn] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [gas, { ...turn, x: turn.x + 54, y: turn.y + 30 }] })
    await p.waitForFunction(() => clod.input.stick.x > .97)
    await step(25)
    assert.ok(await p.evaluate(() => clod.game.guide.speed > 4 && clod.game.state.fling.foot.drive.gas === 1))
    // Tip and right the same car with both fingers still on the glass.
    // Lifting the gas while it is hidden must also reach the input layer.
    const roll = inverted => p.evaluate(inverted => {
      const { game, step } = clod, drive = game.state.fling.foot.drive, { body } = drive.car
      body.setTranslation({ x: 81, y: inverted ? 2.2 : .71, z: -113 }, true)
      body.setRotation({ x: 0, y: 0, z: +inverted, w: +!inverted }, true)
      body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      body.setAngvel({ x: 0, y: 0, z: 0 }, true)
      step(3, 1 / 60, false)
      return [document.querySelector('.thumb.gas').checkVisibility(), drive.gas]
    }, inverted)
    assert.deepEqual(await roll(true), [false, 0])
    assert.deepEqual(await roll(false), [true, 1], 'landing lost the held throttle')
    assert.deepEqual(await roll(true), [false, 0])
    await send('touchEnd', gas)
    assert.deepEqual(await roll(false), [true, 0], 'hidden throttle stuck down after release')
    await send('touchMove', { ...turn, x: turn.x + 50, y: turn.y + 46 })
    await step(2)
    assert.ok(await p.evaluate(() => clod.input.stick.x > .9 && clod.game.state.fling.foot.drive.gas === 0))
    await send('touchEnd')
    await send('touchStart', turn)
    await send('touchMove', { ...turn, y: turn.y + 57 })
    await p.waitForFunction(() => clod.input.stick.y < -.97)
    await step(40)
    assert.equal(await p.evaluate(() => clod.game.guide.gear), 'R')
    await send('touchEnd')
    await send('touchStart', gas)
    await send('touchCancel')
    await p.waitForFunction(() => !document.querySelector('.thumb.gas.on'))
    await step()
    assert.equal(await p.evaluate(() => clod.game.state.fling.foot.drive.gas), 0)
    assert.equal(await visible('.stick.rest'), 0, 'steering lesson returned after a full drag')

    await p.evaluate(async () => {
      const { guide, hud } = clod.game
      guide.start(guide.courses[0])
      hud.news("Police in pursuit of a van full of other people's money")
      clod.step(3, 1 / 60, false)
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    assert.ok(await p.evaluate(() => {
      const clock = document.querySelector('.tally')
      return clock.textContent.includes(clod.game.guide.progress) && clock.checkVisibility({ opacityProperty: true }) &&
        clock.getBoundingClientRect().bottom <= document.querySelector('.live.on').getBoundingClientRect().top
    }), 'headline covered the trial clock')
    await p.evaluate(() => {
      const { game: g, step, THREE } = clod
      g.play('roam')
      const b = g.town.buildings.find(b => b.spec.tenants === 'hotel')
      const bay = b.shell.bay(2 * b.structure.grid.cols)
      g.stroll(new THREE.Vector3(...b.to(b.spec.w / 2 - 1.35, bay.y0 + .19, -6.98)), -b.spec.ry - Math.PI / 2, false, () => {})
      step(38, 1 / 60, false)
    })
    assert.equal(await visible(driving), 0, 'driving controls visible inside the hotel')
    assert.equal(await visible('.thumb.board:has(svg)'), 0, 'car handle visible inside the hotel')
    assert.equal(await p.locator('.thumb.flop').innerText(), 'Jump')
    assert.equal(await p.locator('.thumb.smack').innerText(), 'Smack')
    await tap()
    assert.ok(await p.locator('.floor-plan').isVisible(), 'the hotel opens on its current floor')
    await back()
    await p.locator('.thumb.stop').tap()
    await step()
    await p.locator('[data-digit="3"]').tap()
    const diagram = p.locator('.phones [data-in=Gas]')
    const rect = await diagram.boundingBox()
    assert.ok(rect.width >= 24 && rect.height >= 40, 'driving help is too small to tap')
    await diagram.tap()
    assert.match(await p.locator('.says').innerText(), /accelerate/i)
    for (const shortcut of await p.locator('.phones [data-in=Map]').all()) {
      await shortcut.tap()
      assert.match(await p.locator('.says').innerText(), /street or floor map/i)
    }
    if (process.env.OUT) await p.screenshot({ path: process.env.OUT + '/help-' + width + '.png' })
    assert.deepEqual(errors, [])
    console.log('PASS', width, height, 'tap, pin, drag, cancel, drive, roll, floor, back')
    await context.close()
  }
} finally { await browser.close() }
