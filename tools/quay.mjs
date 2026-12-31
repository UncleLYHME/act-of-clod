import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 1008, height: 585 })
  await page.evaluate(() => {
    const { g, town, input, wait, stand, need, until, tap } = bay
    bot.clean()
    input.use('keys')
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.28)
    const f = town.fixtures.all.find(f => f.machine?.tip === 'Quay crane')
    const load = g.physics.things.find(t => t.name === 'Freight container' && t.spec.nature === 'moved')
    bay.box = () => load.body.translation()
    bay.station = f.machine
    bay.change = (verb, expected, command = tap) => {
      need(g.moment.operate === verb, verb + ' missing ' + JSON.stringify(g.moment))
      command()
      until(() => g.moment.operate === expected, 2.2, 'no ' + expected)
    }
    stand(224, 164, -1.62)
    wait(.42)
  })
  await shot('gantry')
  await page.evaluate(() => {
    const { change, wait, stand } = bay
    stand(206.06, 162, -Math.PI / 2)
    change('Unload', 'Stop')
    wait(2.95)
  })
  await shot('sling')
  console.log(await page.evaluate(() => {
    const { g, box, change, need, wait, until, pressB } = bay
    change('Stop', 'Resume', pressB)
    const held = box()
    need(held.y > 5.8 && held.x > 193 && held.x < 198.8, 'load never cleared parapet ' + JSON.stringify(held))
    wait(.61)
    need(box().x === held.x && box().y === held.y, 'brakes failed')
    change('Resume', 'Stop')
    until(() => g.moment.operate === 'Load', 7, 'load never arrived')
    const land = box()
    need(land.x > 198 && land.y < 1.26, 'wrong landing')
    return [held, land]
  }))
  await shot('cargo')
  await page.evaluate(() => {
    const { g, change, until, need, box, town, wait } = bay
    change('Load', 'Stop')
    until(() => g.moment.operate === 'Unload', 10, 'failed to reload')
    need(box().x < 192 && box().y > 2.68 && box().y < 2.74, 'missing from barge')
    change('Unload', 'Stop')
    bay.stand(198.76, 162, Math.PI / 2)
    until(() => bay.station.verb === 'Resume', 9, 'walked through cargo')
    need(g.walker.grounded && box().y >= 2.92, 'crushed on quay')
    bay.stand(206.06, 162, -Math.PI / 2)
    change('Resume', 'Stop')
    until(() => g.moment.operate === 'Load', 4, 'failed to finish unloading')
    change('Load', 'Stop')
    wait(2.5)
    bay.station.thing.loosen()
    wait(.42)
    const held = box()
    wait(.64)
    need(box().x === held.x && box().y === held.y && !bay.station.verb, 'disconnected switch still live')
    town.reset()
    wait(.38)
    need(bay.station.verb === 'Unload' && box().x < 192 && box().y < 2.74, 'reset')
    bay.stand(184, 176, .94)
    wait(.37)
  })
  await shot('barge')
  console.log('Quay OK at', hz)
})
