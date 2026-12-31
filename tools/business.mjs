import { forecourt } from './forecourt.mjs'
import { lots, point } from '../src/world/city/blocks.ts'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 960, height: 576 })
  const stock = await page.evaluate(() => {
    const { town, g, input, stand, need, tap, wait, until } = bay
    bot.clean()
    input.use('keys')
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.38)
    const list = town.fixtures.all.filter(f => f.machine)
    bay.offer = (name, label, d = 1.12, match = () => true) => {
      const f = list.find(item => item.machine.tip === name && match(item))
      need(f, name + ' missing')
      const { at, yaw } = f
      const foot = stand(at.x + d * Math.sin(yaw), at.z + d * Math.cos(yaw), -yaw)
      need(foot.visit.focus === f && g.moment.operate === label, name + ' not offered ' +
        JSON.stringify([g.moment, g.walker.pos, f.at, g.rig.heading, f.yaw]))
      return bay.shop = { m: f.machine, foot }
    }
    bay.press = (label, device = tap) => {
      const { foot, m } = bay.shop
      need(g.moment.operate === label, label + ' hidden ' + JSON.stringify(g.moment))
      device()
      need(foot.visit.operator, 'No operator ' + m.tip)
      until(() => !foot.visit.operator, 4, label + ' timed out')
      wait(.1)
    }
    bay.expect = (label, t = 3.3) => {
      const { m } = bay.shop
      until(() => g.moment.operate === label && m.verb === label, t, label + ' on ' + m.tip)
    }
    const totals = {}
    for (const { machine } of list) totals[machine.tip] = (totals[machine.tip] ?? 0) + 1
    return totals
  })
  console.log(stock)
  for (const v of [1, 5, 6, 4, 0, 3, 7]) {
    const lot = lots.find(l => l.use === 'shop' && l.variant === v)
    const p = point(lot, -.01, 4.71)
    await page.evaluate(([p, yaw]) => { bay.stand(p.x, p.z, yaw); bay.wait(.68) }, [p, -lot.ry - .144])
    await shot('trade-' + v)
  }
  await page.evaluate(() => {
    const { g, need, tap, wait, offer, press, expect, town, stand } = bay
    const { m } = offer('Living room TV', 'TV on')
    press('TV on')
    expect('Channel')
    const sofa = town.fixtures.all.find(f => f.remote?.receiver === m)
    const { at, yaw } = sofa
    const { visit } = stand(at.x + Math.sin(yaw), at.z + Math.cos(yaw), -yaw)
    need(visit.focus === sofa, 'sofa not offered')
    tap(); wait(2.45)
    need(visit.seat?.settled && g.moment.remote === 'Channel', 'no remote')
  })
  await shot('television')
  await page.evaluate(() => {
    const { g, need, tap, wait } = bay
    tap('KeyQ'); wait(.79)
    need(g.moment.remote === 'TV off', 'remote switch')
  })
  await shot('derby')
  await page.evaluate(() => {
    const { g, need, tap, wait, offer, press, expect, town } = bay
    tap('KeyQ'); wait(.33)
    need(g.moment.remote === 'TV on' && !town.fixtures.running.has(bay.shop.m), 'screen stayed on')
    tap(); wait(.8)
    offer('Espresso', 'Brew')
    press('Brew')
    wait(.3)
  })
  await shot('coffee-stream')
  await page.evaluate(() => { bay.expect('Drink'); bay.wait(.3) })
  await shot('coffee-full')
  await page.evaluate(() => { bay.tap(); bay.wait(.91) })
  await shot('coffee-taste')
  await page.evaluate(() => {
    const { offer, press, expect, wait, input, pressB } = bay
    expect('Brew')
    offer('Bread oven', 'Bake')
    input.use('pad')
    press('Bake', pressB)
    expect('Eat'); wait(.21)
  })
  await shot('fresh-buns')
  await page.evaluate(() => {
    const { offer, press, expect, input, tap, wait } = bay
    input.use('keys')
    for (let n = 0; n < 3; n++) press('Eat')
    expect('Bake')
    offer('Listening station', 'Play')
    press('Play')
    expect('Stop')
    wait(.31)
  })
  await shot('vinyl')
  await page.evaluate(() => {
    const { offer, press, expect, input, wait } = bay
    press('Stop')
    expect('Play')
    offer('Produce scale', 'Weigh')
    input.use('touch')
    wait(.34)
  })
  await page.setViewportSize({ width: 390, height: 690 })
  await page.locator('.thumb.board').tap({ timeout: 2500 })
  await page.evaluate(() => {
    bay.expect('Eat')
    bay.need(bay.buttons().includes('Eat'), 'no sample')
  })
  await shot('taste-touch')
  await page.locator('.thumb.board').tap({ timeout: 2500 })
  await page.evaluate(() => {
    const { need, wait, shop } = bay
    wait(2.27)
    need(!shop.foot.visit.operator && shop.m.verb === 'Eat', 'taste')
  })
  await page.setViewportSize({ width: 960, height: 576 })
  await page.evaluate(() => {
    const { offer, press, expect, input, wait } = bay
    input.use('keys')
    const { foot } = offer('Health check', 'Check')
    const { g, need, tap } = bay
    const fling = g.state.fling
    const reports = [], say = foot.w.say
    foot.w.say = text => { reports.push(text); say(text) }
    tap()
    // A new injury during the approach must count even without a fall.
    fling.claim.hurt.set('head', 27)
    expect('Check')
    foot.w.say = say
    need(reports.includes('A bit scuffed'), 'stale health status ' + JSON.stringify(reports))
    wait(.18)
  })
  await shot('health')
  await page.evaluate(() => {
    const { g, need, move } = bay
    const start = g.rig.heading
    move('KeyD', .69)
    const turn = Math.acos(Math.cos(g.rig.heading - start))
    need(turn < .08, 'counter steering a sideways walk by ' + turn)
    bay.offer('Potting bench', 'Water')
    bay.press('Water')
    bay.wait(.25)
  })
  await shot('sprinkle')
  await page.evaluate(() => { bay.expect('Prune') })
  await shot('daisy')
  await page.evaluate(() => {
    bay.press('Prune')
    bay.expect('Water')
    bay.offer('Easel', 'Paint')
    bay.tap(); bay.wait(1.42)
  })
  await shot('brush')
  await page.evaluate(() => { bay.expect('Wash'); bay.wait(.44) })
  await shot('art')
  await page.evaluate(() => { bay.press('Wash'); bay.expect('Paint') })
  for (const kind of ['office', 'shed', 'house']) {
    const lot = lots.find(l => l.use === kind)
    const p = point(lot, 0, lot.d / 2 - 1.075)
    await page.evaluate(([p, yaw]) => { bay.stand(p.x, p.z, yaw); bay.wait(.44) }, [p, -lot.ry])
    await shot('trade-' + kind)
  }
  await page.evaluate(() => {
    bay.offer('Photocopier', 'Copy')
    bay.press('Copy')
    bay.expect('Unjam')
  })
  await shot('copies')
  await page.evaluate(() => {
    const { offer, press, expect, need, g, wait } = bay
    press('Unjam')
    expect('Copy')
    const { m } = offer('Dispatch belt', 'Start')
    const origin = m.thing.home.p
    const crates = g.physics.things.filter(t => t.name.endsWith(' crate') && origin.distanceTo(t.home.p) < 2.1)
    need(crates.length === 3, 'loading bay cargo ' + crates.map(t => t.name).join(','))
    // A parcel can land on a second one. Count the crates past the end
    // of the belt, including any that came to rest on top of the pile.
    const axis = new bay.T.Vector3(1, 0, 0).applyQuaternion(m.turn)
    bay.delivered = () => crates.filter(t => axis.dot(new bay.T.Vector3().copy(t.body.translation()).sub(origin)) > 2.05).length
    need(!bay.delivered(), 'crates already off belt')
    press('Start')
    expect('Stop')
    wait(.28)
  })
  await shot('loading')
  await page.evaluate(() => {
    const { expect, need, g, wait, shop } = bay
    expect('Start', 4.2)
    wait(.67)
    need(bay.delivered() === 3, 'conveyor delivered ' + bay.delivered() + ' out of three')
    need(!g.town.fixtures.running.has(shop.m), 'belt running forever')
  })
  await shot('dispatched')
  console.log('Homes, every shop trade, office and working conveyor, keys/pad/touch', hz, 'Hz')
})
