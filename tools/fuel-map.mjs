// node tools/fuel-map.mjs [60] — reach a pump using the map, then the compass.
import assert from 'node:assert/strict'
import { painted } from './browser.mjs'
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  page.setDefaultTimeout(5000)
  const tick = () => page.evaluate(() => bay.wait(.06))
  const key = async k => { await page.keyboard.press(k); await tick() }
  const choose = async name => {
    await painted(page)
    await page.getByRole('button', { name, exact: true }).tap()
    await tick()
  }
  const symbol = async (width, height, centre) => {
    const [x, y] = await page.locator('.fold canvas').evaluate((c, [w, h, z]) => {
      const b = c.getBoundingClientRect(), p = bay.g.guide.fuel.front
      return [b.left + (c.clientLeft + c.clientWidth * (.5 + p.x / w)) * b.width / c.offsetWidth,
        b.top + (c.clientTop + c.clientHeight * (.5 + (p.z - z) / h)) * b.height / c.offsetHeight]
    }, [width, height, centre])
    await page.touchscreen.tap(x, y)
    await tick()
    assert.ok(await page.evaluate(() => bay.g.guide.target === bay.g.guide.fuel))
  }
  await page.evaluate(() => {
    const { g, town, input, wait } = bay
    bot.clean()
    input.use('keys')
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    const { traffic, streets } = town.life
    // The tram crosses both approaches. Isolate the printed route from traffic.
    town.movers.tram.remove()
    traffic.most = 0
    for (const d of traffic.drivers) d.car.leave()
    streets.tick = Infinity
    for (const c of streets.people) c.actor.leave()
    wait(.26)
  })
  await key('m')
  assert.equal(await page.locator('.directory li').count(), 25)
  await symbol(132, 208, -13)
  assert.ok(await page.evaluate(() => {
    const { trail, fuel } = bay.g.guide, end = trail?.legs.at(-1)
    return end?.by === 'walk' && end.x === fuel.front.x && end.z === fuel.front.z &&
      trail.legs.every(l => l.by === 'walk' || l.by === 'hall')
  }))
  await key('m')
  assert.equal(await page.locator('.directory li').count(), 24)
  await symbol(288, 454, -20)
  await key('m')
  await choose('Clear pin')
  await page.evaluate(() => {
    const { g, pad, tap, wait, need } = bay
    tap()
    bot.transfer(true)
    const car = g.state.fling.foot.drive.car
    car.spec.axles.tank.litres = 6
    wait(.4)
    need(document.querySelector('.tally').textContent.includes('Map → Fuel'), 'no directions on reserve')
    const press = i => {
      pad.buttons[i].pressed = true
      wait()
      pad.buttons[i].pressed = false
      wait(.17)
      return document.activeElement.textContent
    }
    press(8)
    need(press(15) === 'Repairs' && press(15) === 'Fuel', 'cannot focus fuel by pad')
    press(0)
    need(g.guide.target === g.guide.fuel && !g.guide.trail.park, 'could not pin fuel by pad')
    g.guide.pin(g.guide.addresses[2])
    car.spec.axles.tank.litres = 0
    wait(.45)
    need(g.guide.showTow, 'no tow on the street')
  })
  await key('m')
  for (const [width, height] of [[320, 568], [500, 320], [568, 320], [840, 470]]) {
    await page.setViewportSize({ width, height })
    await tick()
    await painted(page)
    await page.evaluate(() => {
      const { need } = bay
      const sheet = document.querySelector('.survey'), bounds = sheet.getBoundingClientRect()
      const actions = [...sheet.querySelectorAll('footer button')].filter(b => b.checkVisibility())
      need(actions.map(b => b.textContent).join() === 'Back,Call tow,Fuel,Routes,Clear pin', 'missing map action')
      need(sheet.querySelector('.directory').clientHeight >= 88, 'no space left for the address list')
      for (const el of [sheet.querySelector('header b'), ...actions]) {
        const b = el.getBoundingClientRect()
        need(b.top >= 0 && b.bottom <= innerHeight && b.right <= bounds.right &&
          b.left >= bounds.left && el.scrollWidth <= el.clientWidth + 1, 'clipped ' + el.textContent)
      }
    })
    if (width === 320 || width === 568) await shot('fuel-map-' + width)
  }
  await choose('Fuel')
  await page.evaluate(() => {
    const { g, input, wait, need, park, town, hz } = bay, { guide, walker } = g
    const { car } = g.state.fling.foot.drive, point = guide.fuel.front
    const tank = car.spec.axles.tank, stamps = guide.completed, visits = guide.count
    need(guide.target === guide.fuel && !guide.recovery.active && tank.empty, 'fuel button summoned a tow')
    tank.litres = 6
    for (const [x, yaw] of [[20, Math.PI / 2], [81, -Math.PI / 2]]) {
      park(car, x, -8, yaw)
      wait(.48)
      guide.pin(guide.fuel)
      need(guide.trail?.legs.every(l => l.by === 'drive'), 'got out before the pumps')
      let brake = false, peak = 0
      for (let i = 0; i < hz * 10; ++i) {
        const p = walker.pos, v = walker.vel.length(), aim = guide.trail?.aim ?? point
        const angle = Math.atan2(aim.x - p.x, aim.z - p.z) - walker.yaw
        input.stick.x = -Math.max(-1, Math.min(1, Math.atan2(Math.sin(angle), Math.cos(angle)) * 3.62))
        if (Math.hypot(point.x - p.x, point.z - p.z) < v * v / 43 + .42) brake = true
        input.stick.y = !brake && v < 7 ? 1 : 0
        if (brake) input.press('Space')
        peak = Math.max(peak, v)
        wait()
        if (brake && v < .16) break
      }
      input.stick.x = input.stick.y = 0
      input.release('Space')
      wait(.42)
      need(peak >= 7 && !guide.target && guide.pump === 2 && guide.at.distanceTo(point) < 1.5, 'missed the pumps from ' + x)
      need(!car.spec.axles.wear.damaged && town.station.pumps.every(p => p.ready), 'approach hit a pump')
      need(!guide.stamped(guide.fuel) && guide.completed === stamps && guide.count === visits, 'fuel gave a stamp')
    }
    tank.litres = 0
    wait(.24)
    need(guide.canTow && !guide.showTow && document.querySelector('.tally').textContent.includes('Pump 2'), 'tow obscured pump')
  })
  await shot('fuel-map-park')
  await page.evaluate(() => {
    const { g, town, wait, need, tap, park, input, buttons } = bay
    const { guide } = g, car = guide.vehicle, drive = g.state.fling.foot.drive
    const tank = car.spec.axles.tank
    const obstacle = (x, y, z, half) => town.site.add({ name: 'Test stop', nature: 'fixed', cover: 'street',
      at: [x, y, z], value: 0, shapes: [{ kind: 'box', half }] })
    park(car, 55, -23)
    const posts = [-1, 1].map(side => obstacle(55 + side * 1.48, 1, -22.96, [.15, 1, .21]))
    wait(.2)
    tap()
    tap()
    wait(.32)
    need(drive.blocked && drive.car === car, 'walked through the posts')
    input.use('touch')
    wait(2)
    need(!drive.blocked && !guide.pump && guide.showTow && buttons().includes('Call a tow') &&
      document.querySelector('.tally').textContent.includes('Exit blocked'), 'lost tow after refused exit')
    for (const post of posts) post.body.setEnabled(false)
    wait(.12)
    tank.litres = 7
    const kerb = obstacle(55, .38, -23, [.41, .24, .56])
    car.body.setTranslation({ x: 55, y: 1.16, z: -23 }, true)
    wait(1.25)
    need(!drive.grounded && !drive.trapped && !guide.pump && guide.showTow, 'lost tow on a high kerb')
    tank.litres = 0
    wait(.3)
    need(!guide.pump && guide.showTow, 'lost tow while beached on empty')
    kerb.body.setEnabled(false)
    wait(1.1)
    need(guide.pump === 2 && !guide.showTow, 'did not offer pump after landing on tyres')
    park(car, 55, -25, 0)
    wait(.38)
    need(guide.pump === 3, 'ignored the side of the cap')
    // The first door check passes. Block the pavement during the exit.
    tap()
    tap()
    bay.until(() => drive.transfer?.progress < .4, 4, 'no exit in progress')
    const at = drive.transfer.at.clone()
    const late = [-1, 1].map(side => obstacle(55 + side * Math.abs(at.x - 55), 1, at.z, [.17, 1, .22]))
    wait(2.8)
    need(drive.car === car && !drive.busy && guide.showTow && !guide.pump, 'lost tow after landing blocked')
    for (const post of late) post.body.setEnabled(false)
    wait(.2)
    tap()
    bot.transfer(false)
    wait(.44)
    need(guide.pump === 3 && document.querySelector('.tally').textContent.includes('pump 3'), 'lost instructions on foot')
    bay.stand(55, -10)
    guide.pin(guide.fuel)
    const hit = p => g.state.fling.first(p.thing, 9)
    hit(town.station.pumps[0])
    wait(.08)
    need(guide.target === guide.fuel, 'one broken pump closed station')
    town.station.pumps.slice(1).forEach(hit)
    wait(.08)
    need(!guide.target && !town.station.open, 'pin still leads to ruined station')
  })
  await key('m')
  assert.ok(await page.getByRole('button', { name: 'Petrol station closed' }).isDisabled())
  await key('m')
  await page.evaluate(() => {
    bay.g.guide.start(bay.g.guide.courses[0])
    bay.wait(.05)
  })
  await key('m')
  assert.equal(await page.locator('.atlas.on-route').count(), 1)
  assert.equal(await page.locator('.fuel-button').count(), 0)
})
console.log('PASS at ' + hz + ' Hz. Fuel and tow, small maps, pad, touch, both turns, pump choice and closure.')
