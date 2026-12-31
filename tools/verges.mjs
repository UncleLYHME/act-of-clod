// Check real parked cars and walk the spur off 28th into the woods.
import { forecourt } from './forecourt.mjs'
import { laybys } from '../src/world/city/boulevards.ts'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 1012, height: 590 })
  console.log(await page.evaluate(bays => {
    const { g, input, town, need, stand, wait, tap, until } = bay
    bot.clean()
    input.use('keys')
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.38)
    const ids = new Set()
    const cars = town.parked.filter(t => t.home.p.x > 200)
    need(cars.length === bays.length, cars.length + ' parked cars')
    for (const p of bays) {
      const car = cars.find(t => Math.hypot(t.home.p.x - p.x, t.home.p.z - p.z) < .01)
      const id = car && g.customs.get(car)?.id
      need(id === 'lot.' + Math.round(1000 * p.x) + '.' + Math.round(1000 * p.z), 'missing upgrade key at ' + p.x)
      ids.add(id)
    }
    need(ids.size === bays.length, 'shared saved paint')
    bay.board = index => {
      const car = cars[index], a = car.spec.axles, door = a.doors[0]
      const pos = car.body.translation(), yaw = car.spec.ry
      town.site.cabins.empty(car)
      const dx = door.side * 1.55, dz = door.outer.z, cos = Math.cos(yaw), sin = Math.sin(yaw)
      const { drive } = stand(pos.x + dx * cos + dz * sin, pos.z - dx * sin + dz * cos, -yaw - door.side * Math.PI / 2)
      need(drive.nearby === car && drive.nearSeat === 0, index + ' could not reach driver door')
      tap()
      need(drive.intent.pending?.seat === 0, 'no confirmation')
      tap()
      until(() => drive.car === car && !drive.busy, 4, 'boarding ' + index)
      wait(.4)
      tap()
      tap()
      until(() => !drive.car && !drive.busy, 4, 'leaving ' + index)
      wait(.26)
      need(g.walker.grounded && !a.occupied && door.angle < .01, index + ' stuck in door')
      return car.name
    }
    return { bays: cars.length, lamps: town.site.lamps.length, windows: town.site.cabins.tally().windows }
  }, laybys))
  for (const i of [0, 1, 2, 11]) console.log('bay', i, await page.evaluate(i => bay.board(i), i))
  if (process.env.OUT) {
    for (const [name, x, z, yaw] of [
      ['street-park', 358.6, -37, -2.30], ['mural', 150, -8, -Math.PI / 2],
      ['woodland', 1098, 65, 0], ['bankside', 136.7, -115, -.37], ['street-light', 631, -16, Math.PI / 2],
      ['street-roses', 681, 216, -.95],
    ]) {
      await page.evaluate(([x, z, yaw]) => { bay.stand(x, z, yaw); bay.wait(.5) }, [x, z, yaw])
      await shot(name)
    }
  }
  console.log(await page.evaluate(() => {
    const { g, stand, wait, need, until, input } = bay
    stand(1067.2, 45, Math.PI / 2)
    input.press('KeyW')
    until(() => g.walker.pos.x > 1096.45, 14, 'blocked woodland approach')
    input.release('KeyW')
    wait(.38)
    need(g.walker.grounded && Math.abs(g.walker.pos.z - 45) < .35, 'walk left the trail')
    return ['woodland walk', g.walker.pos]
  }))
  await shot('waypost')
  await page.evaluate(() => {
    const { g, stand, wait, need } = bay
    g.setting({ time: 'night', weather: 'rain' })
    stand(632, -16, -Math.PI / 2)
    wait(.45)
    need(g.climate.pools?.count === g.town.site.lamps.length, 'missing lamp pools at night')
  })
  await shot('after-hours')
})
