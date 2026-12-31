// Preview on the road car, leave, refit and reload a real career. The bot
// only arranges a clear drive and funds. Checkout uses the actual controls.
import assert from 'node:assert/strict'
import { visitCustoms } from './visit-customs.mjs'
import { painted } from './browser.mjs'

const hz = Number(process.argv[2] ?? 60)
await visitCustoms(hz, async ({ page, shot, tick, tap, key, size }) => {
  const order = page.locator('.work-order')
  const tab = name => tap('.customs [data-tab=' + name + ']')
  const part = name => tap('[data-part=' + name + ']')
  const review = () => tap('.work-order .main')
  const cash = () => page.evaluate(() => bay.funds().cash)
  const layout = async (width, height) => {
    await size(width, height)
    await painted(page)
    await page.evaluate(() => {
      const { need } = bay
      const area = document.querySelector('.turntable').getBoundingClientRect()
      need(area.width > 115 && area.height > 80, 'no view at ' + innerWidth)
      for (const e of document.querySelectorAll('.work-order, .parts-list, .shop-tabs, .angles, .customs button')) {
        if (!e.checkVisibility()) continue
        const r = e.getBoundingClientRect()
        need(e.scrollWidth <= e.clientWidth + 2 && (e.classList.contains('parts-list') || e.scrollHeight <= e.clientHeight + 2),
          e.className + ' ' + e.textContent.slice(0, 34) + ' spills at ' + innerWidth + ' ' +
          [e.clientWidth, e.scrollWidth, e.clientHeight, e.scrollHeight])
        if (!e.closest('.parts-list')) need(r.top >= -.5 && r.bottom <= innerHeight + .5 &&
          r.left >= -.5 && r.right <= innerWidth + .5, 'inaccessible ' + e.textContent + ' at ' + innerWidth)
      }
      const p = bay.a.root.position.clone().project(clod.camera)
      const x = innerWidth * (.5 + p.x / 2), y = innerHeight * (.5 - p.y / 2)
      need(x > area.left && x < area.right && y > area.top && y < area.bottom, 'covered car at ' + innerWidth)
    })
  }

  await page.evaluate(() => {
    const { visit, need, tap, wait, g, until } = bay
    visit('Hot hatch', 'keys', 'day', true)
    tap('KeyQ')
    need(bay.drive.passenger && !g.moment.tune && !document.querySelector('.customs'), 'passenger shopped')
    tap('Digit1')
    until(() => !bay.drive.busy && !bay.drive.passenger, 3, 'no driver')
    wait(.24)
    tap('KeyV')
    need(g.rig.driverView.active && g.moment.tune, 'no shop from the cabin')
    bay.stock = [bay.a.chassis.geometry, bay.car.spec.motor]
    bay.clock = g.state.fling.time
  })
  await key('q')
  await part('plum')
  const denied = await order.locator('.main').boundingBox()
  await page.touchscreen.tap(denied.x + denied.width / 2, denied.y + denied.height / 2)
  await tick()
  assert.match(await order.locator('.short').innerText(), /175 short/)
  assert.equal(await cash(), 0)
  await tab('engine')
  await part('race')
  await page.evaluate(() => {
    const { a, stock, g, car, need } = bay
    need(a.chassis.geometry !== stock[0] && car.spec.motor === stock[1], 'missing preview or free engine')
    need(a.covers[0].angle && !g.rig.driverView.active && g.state.fling.time === bay.clock, 'shop not held')
  })
  await key('Escape')
  assert.equal(await order.count(), 0)
  await page.evaluate(() => {
    const { a, car, stock, need, g, tap } = bay
    need(!a.covers[0].angle && a.chassis.geometry === stock[0] && car.spec.motor === stock[1] &&
      !clod.save.tuning && g.rig.driverView.active && !clod.camera.view?.enabled, 'cancel leaked into drive')
    tap('KeyV')
    bay.funds().cash = 9500
    clod.save.settings.mph = true
  })
  await size(1250, 740)
  await page.evaluate(() => {
    const { pad, press, wait, need } = bay
    press(12)
    need(document.querySelector('.customs'), 'D-pad could not shop')
    const before = clod.camera.position.clone()
    pad.axes[2] = .75
    wait(.33)
    pad.axes[2] = 0
    need(clod.camera.position.distanceTo(before) > 1, 'right stick did not turn the view')
    press(5)
    need(document.querySelector('[data-tab=rims][aria-pressed=true]'), 'shoulder did not change department')
    press(1)
    need(!document.querySelector('.customs') && !bay.drive.intent.pending, 'pad exit also opened the door')
  })
  await key('q')
  assert.match(await order.innerText(), /60\s*mph/)
  for (const [slot, item] of [['paint', 'lagoon'], ['rims', 'spokes'], ['wing', 'foil'], ['engine', 'race']]) {
    await tab(slot)
    await part(item)
    await shot('customs-' + slot)
  }
  assert.equal(await cash(), 9500)
  assert.match(await order.innerText(), /74\s*mph/)
  await tab('paint')
  const turn = page.locator('.angles button:last-child')
  const before = await page.evaluate(() => clod.camera.position.toArray())
  await turn.click()
  await tick()
  assert.notDeepEqual(await page.evaluate(() => clod.camera.position.toArray()), before)
  for (const [w,h] of [[320,480],[320,568],[390,844],[480,320],[568,320],[844,390],[900,740],[1024,768]]) {
    await layout(w,h)
    if ([320,480,568,844].includes(w)) await shot('customs-' + w + '-' + h)
  }
  await review()
  assert.equal(await order.locator('.invoice li').count(), 4)
  await shot('customs-bill')
  for (const [w,h] of [[320,480],[480,320],[568,320],[390,844]]) {
    await layout(w,h)
    if (w === 480) await shot('customs-bill-small')
  }
  await layout(1024,768)
  await key('Escape')
  assert.equal(await order.locator('.invoice').count(), 0)
  assert.equal(await cash(), 9500)
  await review()
  await review()
  assert.equal(await order.count(), 0)
  assert.equal(await cash(), 5600)
  const id = await page.evaluate(() => {
    const { vehicle, car, stock, a, g, need, wait, input } = bay
    need(car.spec.motor.top > stock[1].top && a.spoiler.visible && !a.covers[0].angle && !clod.camera.view?.enabled,
      'lost motor, wing or camera')
    const paint = a.chassis.geometry, gold = a.tyres[0].geometry
    input.press('KeyW')
    wait(.63)
    input.release('KeyW')
    need(g.walker.vel.length() > 9 && !g.moment.tune, 'missing extra torque or still offering shop')
    g.play('roam')
    wait(.28)
    need(a.chassis.geometry === paint && a.tyres[0].geometry === gold && car.spec.motor.top > stock[1].top,
      'reset stripped custom parts')
    return vehicle.id
  })

  await page.evaluate(() => {
    bay.visit('Hot hatch', 'touch', 'night')
    bay.funds().cash = 5600
  })
  await tap('.thumb.tune')
  await shot('customs-night')
  for (const pick of ['stock', 'lagoon']) {
    await part(pick)
    assert.match(await order.locator('.main').innerText(), /\$0/)
    await review()
    await review()
    assert.equal(await cash(), 5600)
    if (pick === 'stock') await tap('.thumb.tune')
  }
  await page.evaluate(() => bay.visit("Plumber's van", 'keys'))
  await key('q')
  assert.equal(await order.locator('[data-tab=wing]').count(), 0)
  await tab('engine')
  await part('sport')
  await shot('customs-van')
  await key('Escape')
  await page.evaluate(() => bay.visit('Milk float', 'keys'))
  await key('q')
  assert.equal(await order.locator('[data-tab]').count(), 2)
  await key('Escape')
  await page.reload({ timeout: 30000 })
  await page.waitForFunction(() => document.documentElement.dataset.ready, null, { timeout: 240000 })
  await page.evaluate(id => {
    const { game: g, save } = clod
    const car = g.town.parked.find(c => g.customs.get(c)?.id === id)
    if (!car?.spec.axles.spoiler?.visible || car.spec.motor.top < 32 ||
        save.tuning[id].fitted.paint !== 'lagoon' || save.tuning[id].fitted.rims !== 'spokes') throw Error('lost parts after reload')
  }, id)
  console.log('PASS shop controls, held preview, camera, checkout, refits, fuel types and save reload at', hz, 'Hz')
})
