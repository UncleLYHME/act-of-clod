import { forecourt } from './forecourt.mjs'
import { council, gallery, police, school } from '../src/world/city/venues.ts'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 966, height: 581 })
  console.log(await page.evaluate(() => {
    const { town, g, input, stand, need, tap, wait, until } = bay
    bot.clean()
    input.use('keys')
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.3)
    const buttons = town.fixtures.all.filter(f => f.machine)
    bay.face = (name, label, d = 1.2) => {
      const f = buttons.find(f => f.machine.tip === name && f.machine.verb === label)
      need(f, label + ' missing at ' + name)
      const { at, yaw } = f
      const foot = stand(at.x + d * Math.sin(yaw), at.z + d * Math.cos(yaw), -yaw)
      need(foot.visit.focus === f && g.moment.operate === label, name + ' not offered ' +
        JSON.stringify([g.moment, g.walker.pos, f.at, g.rig.heading, f.yaw]))
      return bay.site = { m: f.machine, foot }
    }
    bay.act = (label, device = tap) => {
      const { foot, m } = bay.site
      need(g.moment.operate === label, label + ' hidden ' + JSON.stringify(g.moment))
      device()
      need(foot.visit.operator, 'no hand at ' + m.tip)
      until(() => !foot.visit.operator, 4.5, label + ' timed out')
      wait(.124)
    }
    bay.offer = (label, t = 4.5) => {
      const { m } = bay.site
      until(() => g.moment.operate === label && m.verb === label, t, label + ' on ' + m.tip)
    }
    bay.view = (x, z, yaw = 0) => { stand(x, z, yaw); wait(.69) }
    return { glass: town.site.glass.mesh.count, buttons: buttons.length, seats: town.fixtures.all.filter(f => f.kind === 'seat').length }
  }))
  for (const venue of [council, gallery, police, school]) {
    await page.evaluate(({ x, z, ry, d, cos }) => bay.view(x, z + cos * (d / 2 + 6), -ry), venue)
    await shot('front-' + venue.use)
    console.log(await page.evaluate(v => {
      const { g, town, input, wait, need, T } = bay
      const { x, z, cos, d, use } = v
      const depth = () => d / 2 - (g.walker.pos.z - z) * cos
      const doors = [1, -1].map(e => town.doors.entranceAt(new T.Vector3(x, 1, z + cos * e * d / 2), 1))
      const swings = [false, false]
      function walk(goal) {
        input.press('KeyW')
        for (let i = 0; i < bay.hz * 7 && depth() < goal; i++) {
          wait()
          for (const [j, door] of doors.entries()) swings[j] ||= !!door && !!town.doors.swing(door)
        }
        input.release('KeyW')
        wait(.44)
      }
      walk(1.5)
      need(swings[0] && town.east.inside(g.walker.pos)?.use === use && town.sheltered(g.walker.pos),
        'failed to enter ' + use + JSON.stringify([swings, g.walker.pos]))
      if (use === 'school') {
        walk(d + 1.3)
        need(swings[1] && depth() > d + 1 && !town.east.inside(g.walker.pos), 'rear door stuck ' + JSON.stringify(g.walker.pos))
      }
      return [use, ...swings]
    }, venue))
    if (venue === school) await page.evaluate(() => bay.view(904, -58.4))
    await shot('lobby-' + venue.use)
  }
  for (const [name, x, z, yaw] of [['schoolroom', 897.75, -58.1, -.586], ['science', 909.17, -58.345, .72],
    ['gallery-floor', 664.827, -6.716, 2.569], ['precinct-desk', 661, -28.79, -.665]]) {
    await page.evaluate(args => bay.view(...args), [x, z, yaw])
    await shot(name)
  }
  await page.evaluate(() => {
    bay.face('Blackboard', 'Draw')
    bay.tap()
    bay.until(() => bay.site.m.tool, 2.4, 'missing chalk')
    bay.wait(.835)
  })
  await shot('chalk')
  await page.evaluate(() => { bay.offer('Erase'); bay.wait(.38) })
  await shot('cat')
  await page.evaluate(() => {
    bay.act('Erase')
    bay.offer('Draw')
    bay.face('Recess bell', 'Ring')
    bay.act('Ring')
    bay.need(!bay.site.m.verb, 'bell did not swing')
  })
  await shot('bell')
  for (const label of ['Solar system', 'Undertow', 'Red-eye flight', 'Nine to five']) {
    await page.evaluate(label => {
      bay.face(label, 'Spin')
      bay.act('Spin')
      bay.offer('Stop')
      bay.wait(.45)
    }, label)
    await shot(label.toLowerCase().replaceAll(' ', '-'))
    await page.evaluate(() => { bay.act('Stop'); bay.offer('Spin') })
  }
  await page.evaluate(() => {
    bay.face('City bell', 'Ring', .89)
    bay.act('Ring')
    bay.face('Council microphone', 'Speak')
    bay.act('Speak')
    bay.wait(1.534)
  })
  await shot('motion')
  await page.evaluate(() => { bay.offer('Speak'); bay.wait(.19) })
  await shot('result')
  await page.evaluate(() => { bay.face('Cadet test', 'True', .995) })
  await shot('quiz')
  await page.evaluate(() => { bay.act('True', bay.pressB); bay.wait(.22) })
  await shot('answer')
  await page.evaluate(() => {
    bay.offer('True')
    bay.input.use('keys')
    bay.face('Cadet test', 'False')
    bay.act('False')
    bay.offer('False')
  })
  await shot('quiz-3')
  await page.evaluate(() => {
    for (const label of ['False', 'True', 'True', 'False', 'True']) {
      bay.face('Cadet test', label, .887)
      bay.act(label)
      if (bay.site.m.verb !== undefined) throw Error('no grade')
      bay.wait(1.962)
    }
  })
  await shot('quiz-badge')
  await page.evaluate(() => bay.offer('True'))
  console.log('Chalk, both bells, exhibits, vote and cadet buttons OK at', hz)
})
