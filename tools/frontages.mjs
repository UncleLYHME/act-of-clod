import { forecourt } from './forecourt.mjs'
import { lots, point } from '../src/world/city/blocks.ts'

const hz = Number(process.argv[2] ?? 60)
const garden = lots.find(l => l.use === 'house' && l.street.name === 'Ladd' && l.path > 9.9)
const cafe = lots.find(l => l.use === 'shop' && l.variant === 4 && l.street.name !== 'Sandy Boulevard')
const shed = lots.find(l => l.use === 'shed' && !l.variant)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 1012, height: 590 })
  await page.evaluate(() => {
    const { g, input, town, need, stand, wait, tap, until } = bay
    bot.clean()
    input.use('keys')
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.44)
    bay.show = ({ x, z }, yaw) => {
      stand(x, z, yaw)
      wait(.5)
    }
    bay.approach = (p, name) => {
      const near = f => (p.x - f.at.x) ** 2 + (p.z - f.at.z) ** 2
      const f = town.fixtures.all.filter(f => f.thing.name === name).sort((a, b) => near(a) - near(b))[0]
      need(f && near(f) < 6 ** 2, 'Missing ' + name)
      const yaw = f.entryYaw ?? f.yaw
      bay.f = f
      const { visit } = stand(f.at.x + Math.sin(yaw) * .944, f.at.z + Math.cos(yaw) * .944, -yaw)
      need(visit.focus === f, 'no approach to ' + name)
      return bay.visit = visit
    }
    bay.checkMail = (verb, next) => {
      need(g.moment.operate === verb, 'missing ' + verb)
      tap()
      need(bay.visit.operator, 'no contact')
      until(() => !bay.visit.operator && bay.f.machine.verb === next, 2.8, 'stuck on ' + verb)
      wait(.08)
      const note = bay.f.machine.tip
      need(g.moment.tip === note && document.querySelector('.tally').textContent === note, 'Missing postcard text')
      need(next === 'Read mail' ? note === 'Postcard' : note.length > 12, 'Wrong side of card')
    }
  })
  for (const [name, l] of [['front-garden', garden], ['front-cafe', cafe], ['front-skids', shed]]) {
    const p = point(l, -3.55, l.path + 4.34)
    await page.evaluate(([p, heading]) => bay.show(p, heading), [p, -l.ry + .361])
    await shot(name)
  }
  await page.evaluate(p => {
    bay.approach(p, 'Letterbox')
    bay.checkMail('Read mail', 'Put back')
  }, point(garden, 0, garden.path))
  await shot('read-post')
  await page.evaluate(p => {
    const { tap, wait, until, need } = bay
    bay.checkMail('Put back', 'Read mail')
    const visit = bay.approach(p, 'Reading chair')
    tap()
    until(() => visit.seat?.settled, 2.6, 'unable to sit on terrace')
    wait(.4)
    need(visit.seat.seat === bay.f, 'wrong chair')
  }, point(cafe, 0, cafe.path))
  await shot('outside-coffee')
  await page.evaluate(() => {
    bay.tap()
    bay.until(() => !bay.visit.seat, 2.7, 'stuck under umbrella')
    bay.wait(.21)
    bay.need(bay.g.walker.grounded, 'feet not down')
  })
  console.log('Mailbox, return, café, sit and stand at', hz, 'Hz')
})
