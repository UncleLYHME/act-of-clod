import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 1000, height: 622 })
  await page.evaluate(() => {
    const { town, g, input, stand, wait, need, until } = bay
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    input.use('keys')
    g.play('roam')
    wait(.42)
    const bench = town.fixtures.all.filter(f => f.thing.name === 'Brick terraces')
    const rail = town.fixtures.all.filter(f => f.thing.name === 'Four in a row')
    need(bench.length === 48 && rail.length === 7, 'square not furnished')
    bay.play = (col, verb = 'Drop ' + (col + 1)) => {
      const key = rail[col]
      const foot = stand(key.at.x, key.at.z + 1.32, 0)
      need(foot.visit.focus === key && key.machine.verb === verb, 'not available ' + JSON.stringify([col, key.machine.verb, foot.visit.focus?.at]))
      bay.tap()
      until(() => !rail.some(k => k.machine.verb), 2, 'no press ' + JSON.stringify([col, g.walker.pos]))
    }
    bay.rail = rail
    bay.bench = bench
    stand(344, 7.38)
  })
  await shot('grand-square')
  await page.evaluate(() => {
    const { g, input, until, wait, need, rail } = bay
    input.press('KeyW')
    until(() => g.walker.pos.z < -.826, 4, 'central entrance')
    input.release('KeyW')
    wait(.43)
    need(g.state.fling.foot.visit.focus === rail[3], 'missed middle')
    bay.play(0)
    wait(1.26)
  })
  await shot('opening')
  await page.evaluate(() => {
    const { play, wait } = bay
    wait(1)
    for (const i of [4, 4, 1, 5, 3]) { play(i); wait(2.11) }
  })
  await shot('midgame')
  await page.evaluate(() => {
    const { play, wait, need, rail } = bay
    play(6)
    wait(2.53)
    need(rail.every(k => k.machine.verb === 'Clear'), 'no winner')
  })
  await shot('four-red')
  await page.evaluate(() => {
    const { input, stand, rail, pressB, wait, need } = bay
    input.use('pad')
    stand(344, -1.38)
    pressB()
    wait(1.31)
    need(rail[1].machine.verb === 'Drop 2', 'could not clear board')
    input.use('keys')
    stand(344.74, -11.18, -3.033)
  })
  await shot('colonnade')
  await page.evaluate(() => {
    const { input, stand, wait, g, need, until, bench, tap, T } = bay
    const a = .903
    for (const side of [-1, 1]) {
      const angle = side * a
      const sprint = stand(344 + 1.26 * Math.sin(angle), -2.31 + 1.26 * Math.cos(angle), Math.PI - angle)
      input.press('KeyW')
      input.press('ShiftLeft')
      const radius = () => Math.hypot(g.walker.pos.x - 344, g.walker.pos.z + 2.31)
      until(() => radius() >= 8.195, 1.33, 'blocked sprint')
      input.release('KeyW')
      input.release('ShiftLeft')
      need(g.state.fling.foot === sprint && g.walker.pos.y > 2.16, 'tripped in aisle ' + JSON.stringify(g.walker.pos))
    }
    stand(344 + 3.54 * Math.sin(a), -2.31 + 3.54 * Math.cos(a), Math.PI - a)
    input.press('KeyW')
    const radius = () => Math.hypot(g.walker.pos.x - 344, g.walker.pos.z + 2.31)
    until(() => radius() >= 8.07, 4, 'terrace stairs')
    input.release('KeyW')
    wait(.39)
    need(g.walker.pos.y > 2.16, 'missing top deck ' + JSON.stringify(g.walker.pos))
    for (const n of [0, 13, 32]) {
      const seat = bench[n]
      const { at, yaw } = seat
      const place = new T.Vector3(at.x + .921 * Math.sin(yaw), at.y - .416, at.z + .921 * Math.cos(yaw))
      g.walker.start(place, yaw + Math.PI, false)
      g.rig.onFoot(g.walker.pos, -yaw)
      wait(.49)
      const foot = g.state.fling.foot
      need(foot.visit.focus === seat, 'seat ' + n + ' ' + JSON.stringify([at, foot.visit.focus?.at, g.walker.pos]))
      tap()
      wait(1)
      need(foot.sitting?.settled, 'sit')
      if (n === 32) break
      tap()
      wait(.86)
      need(!foot.sitting && g.walker.grounded, 'stand')
    }
  })
  await shot('terrace')
  await page.setViewportSize({ width: 394, height: 760 })
  await page.evaluate(() => {
    const { input, stand } = bay
    input.use('touch')
    stand(344, -1.15)
  })
  await page.locator('.thumb.board').tap({ timeout: 1800 })
  await page.evaluate(() => {
    bay.wait(1.83)
    bay.need(!bay.rail[3].machine.verb, 'touch missed button')
  })
  await shot('four-phone')
  await page.setViewportSize({ width: 901, height: 563 })
  await page.evaluate(() => {
    const { g, stand, need, T, town, input, wait } = bay
    g.setting({ time: 'night', weather: 'clear' })
    input.use('keys')
    stand(344, -.67, Math.PI)
    wait(.38)
    const { pools } = g.climate
    const pillars = town.site.lamps.filter(l => l.name === 'Grand Square pillar')
    need(pillars.length === 8, 'missing lights')
    for (const pillar of pillars) {
      const m = new T.Matrix4()
      pools.getMatrixAt(town.site.lamps.indexOf(pillar), m)
      need(m.elements[13] > .014 && m.elements[13] < .08, 'lamp height')
    }
  })
  await shot('terrace-night')
  console.log('Grand Square, all three tiers, four in a row and replay OK at', hz)
})
