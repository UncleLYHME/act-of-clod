// Approach both ends of a service lane. Once the car is on its street,
// only the compass and normal controls guide it between the posts.
import assert from 'node:assert/strict'
import { depots } from '../src/world/fuel/locations.ts'
import { workshops } from '../src/world/garage/locations.ts'
import { AVENUE, STREETS } from '../src/world/city/avenues.ts'
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
const filter = process.argv.slice(3).map(Number)
const stops = [...depots, ...workshops]
const run = filter.length ? filter : stops.map((_, i) => i)
await forecourt(hz, async (page, shot) => {
  page.setDefaultTimeout(6000)
  const tick = () => page.evaluate(() => bay.wait(.08))
  await page.evaluate(() => {
    const { g, town, input, wait, tap, need } = bay
    bot.clean()
    input.use('keys')
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    const { traffic, east } = town.life
    traffic.most = 0
    for (const d of traffic.drivers) d.car.leave()
    east.step = () => {}
    for (const n of east.people) n.actor.leave()
    wait(.36)
    tap()
    bot.transfer(true)
    wait(.2)
    need(g.guide.vehicle, 'missing driver')
    const { guide, walker } = g
    bay.aimAt = (point, pump) => {
      const { hz, wait, input } = bay, { vehicle: car } = guide
      const { name } = point
      need(guide.target?.name === name, 'pinned the wrong site ' + name)
      const legs = guide.trail?.legs
      need(legs?.length && legs.every(l => l.by === 'drive'), 'no drive to ' + name)
      const remaining = () => Math.hypot(point.x - walker.pos.x, point.z - walker.pos.z)
      const stamps = guide.completed, visits = guide.count
      let brake = false, peak = 0
      for (let i = 0; i < hz * 13; i++) {
        const p = walker.pos, v = walker.vel.length(), aim = guide.trail?.aim ?? point
        const angle = Math.atan2(aim.x - p.x, aim.z - p.z) - walker.yaw
        input.stick.x = -Math.max(-1, Math.min(1, Math.atan2(Math.sin(angle), Math.cos(angle)) * 3.62))
        if (remaining() < v * v / 43 + .42) brake = true
        input.stick.y = !brake && v < 7 ? 1 : 0
        if (brake) input.press('Space')
        peak = Math.max(peak, v)
        wait()
        if (brake && (pump ? v < .16 : town.lift.busy)) break
        if (car.spec.axles.wear.damaged) break
      }
      input.stick.x = input.stick.y = 0
      input.release('Space')
      wait(.42)
      const ready = pump ? guide.pump && town.stations.some(s => s.place.name === name && s.pumps.every(p => p.ready))
        : town.lift.busy && town.lift.place.name === name
      const report = { name, speed: Math.round(peak * 3.6), gap: +remaining().toFixed(2), ready: !!ready }
      need(!car.spec.axles.wear.damaged && ready && !guide.target && peak >= 7 && remaining() < 1.62,
        'approach ' + JSON.stringify({ ...report, legs, at: walker.pos, hit: car.spec.axles.wear.damaged }))
      need(stamps === guide.completed && visits === guide.count, 'service gave a stamp')
      return report
    }
  })
  let count = 0
  for (const i of run) {
    const p = stops[i], pump = i < depots.length
    for (const side of [-1, 1]) {
      const road = STREETS.filter(s => !s.dz && Math.min(s.x, s.u) <= p.x && Math.max(s.x, s.u) >= p.x && (s.z - p.z) * side > 0)
        .sort((a, b) => (a.z - b.z) * side)[0]
      assert.ok(road && Math.abs(road.z - p.z) <= (p.drive ?? 18))
      const sign = p.x - Math.min(road.x, road.u) < 25 ? -1 : Math.max(road.x, road.u) - p.x < 25 ? 1 : side
      await page.evaluate(({ x, z, sign }) => {
        const { g, park, wait } = bay
        const car = g.guide.vehicle
        car.spec.axles.tank.litres = 6
        park(car, x, z, sign * Math.PI / 2)
        wait(.48)
      }, { x: p.x - sign * 24, z: road.z - sign * (road.half === AVENUE ? 1.78 : 1.49), sign })
      await page.keyboard.press('m')
      await tick()
      await page.locator('.city-search').fill(p.name)
      await page.keyboard.press('Enter')
      await tick()
      console.log(road.name, await page.evaluate(([stop, pump]) => bay.aimAt(stop, pump), [p, pump]))
      if (side === -1 && [4, 8, 16, 20].includes(i)) await shot('turn-in-' + i)
      if (!pump) await page.evaluate(() => bay.until(() => !bay.town.lift.busy, 6, 'lift did not release'))
      count++
    }
  }
  console.log('Passed', count, 'turns into', run.length, 'workshops and stations at', hz, 'Hz')
})
