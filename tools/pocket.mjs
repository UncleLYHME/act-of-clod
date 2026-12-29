// Open the existing map with a thumb. A drag over the same pixels still steers.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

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
    await p.getByRole('button', { name: 'Get in', exact: true }).tap()
    await step()
    await p.evaluate(() => bot.transfer(true))
    await step(15)
    assert.ok(await p.evaluate(() => !!clod.game.state.fling.foot.drive.car))
    await p.locator('.thumb.smack').tap()
    await step(15)
    const clearance = await p.evaluate(() => {
      const { game: g, camera, THREE, step } = clod
      if (!g.rig.driverView.active) throw Error('no view of the wheel')
      step(1)
      const { car } = g.state.fling.foot.drive
      const { button } = g.town.site.cabins.rigs.get(car).dashboard
      const point = button.getWorldPosition(new THREE.Vector3()).project(camera)
      const x = (.5 + point.x * .5) * innerWidth, y = (.5 - point.y * .5) * innerHeight
      return Math.min(x, innerWidth - x, y, innerHeight - y, ...[...document.querySelectorAll('.thumb:not([hidden])')].map(b => {
        const r = b.getBoundingClientRect()
        return Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) - Math.max(r.width, r.height) / 2
      }))
    })
    assert.ok(clearance > 24, 'a thumb button covers the centre of the wheel')
    // A second finger can open the map without releasing the wheel first.
    const steering = { id: 1, x: width * .21, y: height * .74 }
    await send('touchStart', steering)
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

    await p.evaluate(() => {
      const { game: g, step, THREE } = clod
      g.play('roam')
      const b = g.town.buildings.find(b => b.spec.tenants === 'hotel')
      const bay = b.shell.bay(2 * b.structure.grid.cols)
      g.stroll(new THREE.Vector3(...b.to(b.spec.w / 2 - 1.35, bay.y0 + .19, -6.98)), -b.spec.ry - Math.PI / 2, false, () => {})
      step(38, 1 / 60, false)
    })
    await tap()
    assert.ok(await p.locator('.floor-plan').isVisible(), 'the hotel opens on its current floor')
    await back()
    await p.locator('.thumb.stop').tap()
    await step()
    await p.locator('[data-digit="3"]').tap()
    await p.locator('.phones [data-in=Map]').tap()
    assert.match(await p.locator('.says').innerText(), /street or floor map/i)
    if (process.env.OUT) await p.screenshot({ path: process.env.OUT + '/help-' + width + '.png' })
    assert.deepEqual(errors, [])
    console.log('PASS', width, height, 'tap, pin, drag, cancel, drive, floor, back')
    await context.close()
  }
} finally { await browser.close() }
