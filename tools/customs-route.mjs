// Map, pinned route, actual steering and braking. Only a stopped driver
// inside the painted bay gets the shop. The blue service lift stays idle.
import assert from 'node:assert/strict'
import { CUSTOMS } from '../src/world/layout.ts'
import { visitCustoms } from './visit-customs.mjs'

const hz = Number(process.argv[2] ?? 60)
await visitCustoms(hz, async ({ page, shot, key, tick, size, tap }) => {
  await page.evaluate(() => {
    bay.visit()
    const { g, car, park, tap, need } = bay
    park(car, -45, 108, Math.PI / 2)
    need(!g.moment.tune, 'advertising workshop on the road')
    tap('KeyQ')
    need(!document.querySelector('.workshop'), 'entered on road')
    g.guide.pin(g.guide.lookout)
  })
  await key('m')
  for (const [width, height] of [[900, 620], [320, 480], [390, 844], [568, 320], [785, 420], [1024, 768]]) {
    await size(width, height)
    await page.evaluate(() => {
      const items = [...document.querySelectorAll('.survey footer button:not([hidden])')]
      bay.need(items.length === 6 && items.some(b => b.textContent === 'Tune'), 'missing map shortcut')
      for (const b of items) {
        const r = b.getBoundingClientRect()
        bay.need(r.height >= 39 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && b.scrollWidth <= b.clientWidth + 1,
          b.textContent + ' overflows ' + innerWidth + ' ' + JSON.stringify(r))
      }
    })
    if (width === 568 || width === 320) await shot('customs-map-' + width)
  }
  await tap('.customs-button')
  await page.evaluate(() => {
    const { guide } = bay.g
    bay.need(guide.target === guide.customs && guide.driveUp && !guide.trail.park &&
      guide.trail.legs.every(l => l.by === 'drive'), 'wrong mode or target')
  })
  await key('m')
  const points = await page.locator('.fold canvas').evaluate(canvas => {
    const b = canvas.getBoundingClientRect()
    return [[-62, 103], [-30, 96]].map(([x, z]) => [
      b.left + (canvas.clientLeft + canvas.clientWidth * (.5 + x / 288)) * b.width / canvas.offsetWidth,
      b.top + (canvas.clientTop + canvas.clientHeight * (.5 + (z + 20) / 454)) * b.height / canvas.offsetHeight,
    ])
  })
  for (const [x, z] of points) {
    await page.touchscreen.tap(x, z)
    await tick()
    assert.equal(await page.locator('.survey').count(), 0)
    assert.equal(await page.evaluate(() => bay.g.guide.target === bay.g.guide.customs), true)
    await key('m')
  }
  await key('m')
  const passes = await page.evaluate(goal => {
    const { g, car, drive, a, input, need, wait, park, hz } = bay, { guide, town, walker } = g
    const routes = []
    const visits = guide.count, stamps = guide.completed
    for (const [x, z, yaw, limit] of [[-45, 108, Math.PI / 2, 7.2], [-13, 108, -Math.PI / 2, 6.8], [-41, 86, Math.PI / 2, 5.3]]) {
      park(car, x, z, yaw)
      wait(.5)
      guide.pin(guide.customs)
      let brake = false, peak = 0
      const msg = () => ' from ' + [x, z] + ' at ' + walker.pos.toArray().map(x => x.toFixed(2))
      for (let i = 0; i < hz * 11 && !drive.canTune; i++) {
        const p = walker.pos, v = walker.vel.length(), aim = guide.trail?.aim ?? goal
        const angle = Math.atan2(aim.x - p.x, aim.z - p.z) - walker.yaw
        input.stick.x = -Math.max(-1, Math.min(1, Math.atan2(Math.sin(angle), Math.cos(angle)) * 3.62))
        if (Math.hypot(goal.x - p.x, goal.z - p.z) < v * v / 43 + .42) brake = true
        input.stick.y = !brake && v < limit ? 1 : 0
        if (brake) input.press('Space')
        peak = Math.max(peak, v)
        wait()
        need(!a.wear.damaged && !town.lift.busy, 'route clips a fixture' + msg())
        if (v > 2) need(!g.moment.tune, 'offered tune at speed')
      }
      input.stick.x = input.stick.y = 0
      input.release('Space')
      wait(.4)
      need(peak >= limit && !guide.target && drive.canTune && g.moment.tune, 'missed workshop' + msg())
      need(!guide.stamped(guide.customs) && guide.count === visits && guide.completed === stamps, 'credited a visit')
      routes.push(Math.round(peak * 3.6))
    }
    input.use('touch')
    return routes
  }, CUSTOMS)
  for (const [w, h] of [[1024, 768], [640, 820], [390, 844], [568, 320], [320, 480]]) {
    await size(w, h)
    await page.evaluate(() => {
      const tune = document.querySelector('.thumb.tune'), r = tune.getBoundingClientRect()
      bay.need(r.height >= 43 && !document.querySelector('.thumb.car-part').hidden, 'missing Seat or Tune')
      for (const e of document.querySelectorAll('.thumb:not(.tune), .claim-slip, .tally, .pin, .dials, .stick.rest')) {
        if (!e.checkVisibility({ opacityProperty: true })) continue
        const q = e.getBoundingClientRect()
        bay.need(q.bottom <= r.top || q.top >= r.bottom || q.left >= r.right || q.right <= r.left,
          'Tune covered by ' + e.className + ' at ' + innerWidth)
      }
    })
    if (w === 320 || w === 568) await shot('customs-stop-' + w)
  }
  await tap('.thumb.tune')
  assert.equal(await page.locator('.workshop').count(), 1)
  await tap('.customs [data-back]')
  await page.evaluate(() => {
    const { g, need, tap, wait, a } = bay
    g.guide.start(g.guide.courses[0])
    wait(.1)
    tap('KeyQ')
    need(!g.moment.tune && !document.querySelector('.workshop'), 'timed route allowed shopping')
    g.guide.pin(null)
    a.wear.front.crease = .6
    wait(.1)
    tap('KeyQ')
    need(!g.moment.tune && !document.querySelector('.workshop') &&
      document.querySelector('.tally').textContent.includes('Repair'), 'damaged car bypassed repair bay')
  })
  console.log('PASS map, driving approaches and contextual actions at', hz, 'Hz', passes)
})
