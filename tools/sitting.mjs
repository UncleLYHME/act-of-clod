// Use the ordinary action button in front of the actual furniture.
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  const count = await page.evaluate(() => {
    const { g, town, input, wait, stand, need } = bay
    bot.clean()
    input.use('keys')
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.35)
    const seats = town.fixtures.all.filter(o => o.kind === 'seat')
    bay.chair = (arm = false) => {
      const s = seats.find(o => o.at.x > 800 && o.thing.name.includes(arm ? 'Armchair' : 'sofa'))
      const { at, yaw } = s
      const f = stand(at.x + 1.13 * Math.sin(yaw), at.z + 1.13 * Math.cos(yaw), -yaw)
      need(f.visit.focus === s && g.moment.car === 'Sit', 'wrong prompt ' + JSON.stringify([s.thing.name, g.walker.pos, g.moment]))
      return bay.seat = { s, f }
    }
    bay.check = () => {
      const { s, f } = bay.seat
      need(!g.walker.body.isEnabled() && f.sitting?.settled && g.moment.car === 'Stand', 'standing controls still enabled')
      const hips = g.ragdoll.limbs.pelvis.body.translation()
      need(Math.hypot(hips.x - s.at.x, hips.z - s.at.z) < .01 && Math.abs(hips.y - s.at.y - .106) < .01, 'missed cushion')
    }
    bay.chair()
    return { west: seats.filter(o => o.at.x < 190).length, east: seats.filter(o => o.at.x > 190).length }
  })
  console.log('Seats', count)
  await shot('sofa-offer')
  await page.evaluate(() => { bay.tap(); bay.wait(1.6); bay.check() })
  await shot('sofa-rest')
  await page.evaluate(() => {
    const { tap, wait, need, g, chair, move, input, pressB } = bay
    move('KeyW', .13)
    wait(.57)
    need(!bay.seat.f.sitting && g.walker.body.isEnabled() && g.walker.grounded, 'could not stand by moving')
    chair(true)
    input.use('pad')
    pressB()
    wait(1.1)
    bay.check()
    pressB()
    wait(.57)
    need(g.walker.body.isEnabled(), 'pad did not stand')
    chair(true)
    input.use('keys')
    tap(); wait(1.14)
    bay.check()
  })
  await shot('armchair')
  await page.evaluate(() => {
    const { s, f } = bay.seat
    s.thing.loosen()
    bay.wait(.09)
    bay.need(!f.sitting && !bay.g.state.fling.foot, 'still seated on a loose chair')
    bay.chair()
    bay.input.use('touch')
    bay.wait(.28)
  })
  await page.setViewportSize({ width: 390, height: 720 })
  await page.locator('.thumb.board').tap()
  await page.evaluate(() => {
    bay.wait(1.2)
    bay.check()
    const b = bay.buttons()
    bay.need(b.includes('Stand') && !b.some(s => ['Smack', 'Drive', 'Hook', 'Jump', 'Dive'].includes(s)), b.join())
  })
  await shot('sofa-touch')
  await page.locator('.thumb.board').tap()
  await page.evaluate(() => { bay.wait(.85); bay.need(bay.g.walker.body.isEnabled(), 'touch did not stand') })
  await page.evaluate(() => {
    const { g, town, wait, need, tap, input, T } = bay
    input.use('keys')
    // End a paid walk on an original loose sofa. The claim must leave
    // Gary sitting, with his limbs out of the physics simulation.
    for (const s of town.fixtures.all) {
      if (s.kind !== 'seat' || s.at.x > 140 || s.thing.spec.nature !== 'loose' || s.thing.displaced) continue
      const { at, yaw } = s
      g.stroll(new T.Vector3(at.x + Math.sin(yaw) * .99, at.y - .24, at.z + Math.cos(yaw) * .99), -yaw, false, () => {})
      wait(.29)
      const { fling } = g.state
      if (fling.foot?.visit.focus !== s) continue
      input.press('KeyW')
      tap()
      wait(1.21)
      input.release('KeyW')
      need(fling.foot.sitting?.settled, 'approach input got up again')
      const p = new T.Vector3().copy(s.thing.body.translation())
      fling.claim.feat('Seat check', 28)
      g.retry()
      wait(1.74)
      need(g.state.kind === 'claim' && p.distanceTo(s.thing.body.translation()) < .035, 'seat moved under the claim')
      need(g.ragdoll.limbs.pelvis.body.collider(0).collisionGroups() === 0, 'limbs hit cushion during claim')
      g.walkOff(() => {})
      wait(1.43)
      need(g.walker.body.isEnabled() && g.walker.grounded && !g.state.fling.foot.sitting, 'walk after claim')
      return
    }
    throw Error('No vacant old-town seat')
  })
  console.log('Sofa, armchair, keys, pad, touch, movement and support loss at', hz, 'Hz')
})
