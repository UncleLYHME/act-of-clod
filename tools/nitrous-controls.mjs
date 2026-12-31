// Verify the second eligible model, shop layout on phones, multi-touch,
// gamepad and the interlocks that keep the bottle shut.
import assert from 'node:assert/strict'
import { WASH } from '../src/world/layout.ts'
import { visitCustoms } from './visit-customs.mjs'

const hz = Number(process.argv[2] ?? 60)
await visitCustoms(hz, async ({ page, shot, tick, tap, size }) => {
  await size(568, 320)
  await page.evaluate(() => {
    bay.visit('Stunt double', 'touch', 'night')
    bay.funds().cash = 12000
    bay.need(!bay.buttons().includes('Boost'), 'free boost')
  })
  await tap('.thumb.tune')
  for (const [slot, choice] of [['paint','midnight'], ['rims','turbine'], ['wing','lip'], ['engine','race'], ['boost','nitrous']]) {
    await tap('[data-tab=' + slot + ']')
    await tap('[data-part=' + choice + ']')
  }
  await shot('boost-short')
  await tap('.work-order .main')
  const items = page.locator('.invoice li')
  assert.equal(await items.count(), 5)
  for (const [w,h] of [[320,480], [480,320], [568,320], [390,844]]) {
    await size(w,h)
    const overflow = await page.locator('.invoice').evaluate(b => b.scrollHeight - b.clientHeight)
    if (w === 480 || w === 320) await shot('boost-bill-' + w)
    assert.ok(overflow <= 2, 'invoice cut off by ' + overflow + ' at ' + w)
  }
  await tap('.work-order .main')
  assert.equal(await page.evaluate(() => bay.funds().cash), 7275)
  for (const [w,h] of [[320,480],[320,400],[360,432],[390,445],[320,454],[440,450],[456,458],[455,468],
    [320,568],[375,667],[390,844],[480,320],[568,320],[640,360],
    [667,375],[700,920],[740,360],[844,390],[960,700],[1024,768],[1180,820]]) {
    await size(w,h)
    if (w <= h && h <= 480) await page.evaluate(() => {
      Object.assign(bay.g.state.fling.claim, { chain: 4, chainLeft: 1.2 })
      bay.wait(.08)
      bay.need(document.querySelector('.chain.on'), 'missing chain on a boosted car')
    })
    if ([320,568,700].includes(w)) await shot('boost-controls-' + w)
    await page.evaluate(() => {
      const { need, buttons } = bay
      for (const name of ['Boost', 'Seat', 'Rear', 'View', 'Gas', 'Brake', 'Horn', 'Exit', 'Tune']) {
        need(buttons().includes(name), name + ' missing at ' + innerWidth)
      }
      const elements = [...document.querySelectorAll('.touch .thumb, .dials, .nitrous, .street canvas, .stick.rest span, .chain.on')]
        .filter(e => e.checkVisibility({ visibilityProperty: true }))
      for (const [i, e] of elements.entries()) {
        const a = e.getBoundingClientRect()
        const title = innerWidth + ' ' + e.className
        need(a.left >= 0 && a.top >= 0 && a.right <= innerWidth && a.bottom <= innerHeight, title + ' outside screen')
        if (e.classList.contains('boost')) need(a.width >= 44 && a.height >= 44 && e.scrollWidth <= e.clientWidth + 1,
          title + ' too small')
        for (const next of elements.slice(i + 1)) {
          if (e.contains(next) || next.contains(e)) continue
          const b = next.getBoundingClientRect()
          need(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom,
            title + ' touches ' + next.className + ' ' + JSON.stringify([a,b]))
        }
      }
    })
  }
  await size(568,320)
  await page.evaluate(() => {
    const { park, car, wait, a, need } = bay
    need(a.trackDial && a.nitrous.charge === 5 && a.spoiler.visible && car.spec.motor.top > 28, 'mixed work order')
    bay.lane = () => { park(car, 83.14, -115, 0); wait(.34) }
    bay.lane()
  })
  const session = await page.context().newCDPSession(page), fingers = new Map()
  const at = async button => {
    const r = await page.locator('.thumb.' + button).boundingBox()
    return [r.x + r.width / 2, r.y + r.height / 2]
  }
  const press = (id, [x,y]) => {
    const type = fingers.has(id) ? 'touchMove' : 'touchStart'
    fingers.set(id, { id, x, y })
    return session.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers.values()] })
  }
  const up = id => {
    const point = fingers.get(id)
    fingers.delete(id)
    return session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [point] })
  }
  await press(1, await at('boost'))
  await press(2, [81,180])
  await press(2, [102,197])
  await page.evaluate(() => bay.wait(.56))
  await shot('boost-turn')
  await page.evaluate(() => {
    const { need, a, drive, g, input } = bay
    need(input.device === 'touch' && !input.stick.y && Math.abs(a.steer) > .05 && drive.boosting &&
      Math.abs(g.walker.yaw) > .06 && g.walker.vel.length() > 10, 'could not steer through a burst')
  })
  await up(2)
  await press(3, await at('flop'))
  await tick()
  const left = await page.evaluate(() => {
    bay.need(!bay.drive.boosting && bay.a.braking, 'brake did not cut boost')
    return bay.a.nitrous.charge
  })
  await up(1)
  await tick()
  await up(3)
  await tick()
  assert.equal(await page.evaluate(() => bay.a.nitrous.charge), left)
  await page.evaluate(wash => {
    const { need, drive, g, car, input, a, pad, press, wait, lane, tap, until, T, park } = bay
    lane()
    const start = a.nitrous.charge
    pad.buttons[14].pressed = true
    pad.axes[0] = -.51
    wait(.45)
    need(drive.boosting && a.nitrous.charge < start && Math.abs(a.steer) > .05, 'pad boost and steering')
    press(5)
    need(drive.boosting && drive.horn > 0, 'horn blocked')
    pad.axes[0] = 0
    pad.buttons[0].pressed = true
    wait(.21)
    need(!drive.boosting && a.braking, 'pad brake blocked')
    pad.buttons[0].pressed = pad.buttons[14].pressed = false
    wait(.25)
    lane()
    const still = a.nitrous.charge
    const refuse = why => {
      input.press('KeyN')
      wait(.13)
      input.release('KeyN')
      need(!g.moment.boost, 'offered boost ' + why)
      need(!drive.boosting && a.nitrous.charge === still && !g.nitrous.jet?.parent, 'nitrous used ' + why)
    }
    input.use('keys')
    input.press('KeyS')
    refuse('when reversing')
    input.release('KeyS')
    need(drive.gear === 'R', 'reverse blocked')
    lane()
    tap('Digit2')
    until(() => drive.passenger && !drive.busy, 4, 'could not change seat')
    refuse('as passenger')
    need(!g.moment.boost && !document.querySelector('.nitrous').checkVisibility(), 'passenger boost controls')
    tap('Digit1')
    until(() => !drive.passenger && !drive.busy, 4, 'could not take the wheel')
    a.tank.litres = 0
    refuse('on empty')
    a.tank.litres = 12
    a.wear.engine = .6
    refuse('with a damaged engine')
    a.wear.engine = 0
    a.wear.missing = 1
    refuse('without a wheel')
    a.wear.missing = 0
    park(car, wash.x, wash.z + 10, Math.PI)
    refuse('on the wash belt')
    park(car, 0, -179, 0)
    wait(.28)
    refuse('in the harbour')
    need(g.walker.vel.length() < .1, 'boost button still applied throttle in water')
    lane()
    car.body.setTranslation(new T.Vector3(83, 12, -115), true)
    refuse('in the air')
    car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1), Math.PI), true)
    refuse('upside down')
    lane()
    need(drive.canBoost && a.nitrous.charge === still, 'did not rearm after landing')
    input.use('touch')
    wait(.1)
    tap('Digit2')
    until(() => drive.passenger && !drive.busy, 4, 'could not board as a passenger')
    need(!bay.buttons().includes('Boost'), 'Boost offered in passenger seat')
    tap()
    tap()
    until(() => !drive.car && !drive.busy, 5, 'could not leave')
    need(g.moment.kind === 'foot' && !bay.buttons().includes('Boost') &&
      !document.querySelector('.nitrous').checkVisibility(), 'pedestrian boost')
  }, WASH)
  console.log('PASS Stunt double, five upgrades, steering, horn, brakes, interlocks and phone layout at', hz, 'Hz')
})
