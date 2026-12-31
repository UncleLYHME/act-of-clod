// Summit run with the ordinary movement, mouse look and seating controls.
import { forecourt } from './forecourt.mjs'
import { ascent, summit, terrain } from '../src/world/city/terrain.ts'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 1110, height: 633 })
  await page.evaluate(({ ascent, summit }) => {
    const { g, input, town, stand, wait, need, hz } = bay
    bot.clean()
    input.use('keys')
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    wait(.35)
    const seats = town.fixtures.all.filter(f => f.kind === 'seat' && f.at.x > summit.x && f.at.y > 56)
    need(seats.length === 2, 'missing lookout')
    bay.seat = seats[0]
    stand(ascent[0][0] - 4.3, ascent[0][1], Math.PI / 2)
    bay.walk = (x, z) => {
      const w = g.walker, p = w.pos, lens = clod.camera.position
      const path = [], b = hz * 14
      input.press('KeyW')
      input.press('ShiftLeft')
      let air = 0, flight = 0
      for (let i = 0; i < b; i++) {
        const d = Math.hypot(p.x - x, p.z - z)
        if (d < .57) break
        const change = Math.atan2(x - p.x, p.z - z) - g.rig.yaw
        input.look(Math.atan2(Math.sin(change), Math.cos(change)) / (.0022 * input.sensitivity), 0)
        wait()
        air = w.grounded ? 0 : air + 1 / hz
        flight = Math.max(flight, air)
        if (i % 3 === 0) path.push([p.x, p.y, p.z, lens.x, lens.y, lens.z])
      }
      input.release('KeyW')
      input.release('ShiftLeft')
      wait(.34)
      need(Math.hypot(p.x - x, p.z - z) < 1.5 && w.grounded,
        'stuck walking to ' + [x, z] + ' at ' + JSON.stringify([p, g.rig.yaw, w.grounded, flight]))
      return { path, pos: p, flight }
    }
  }, { ascent, summit })
  await shot('climb-start')
  let air = 0, gap = 0, clearance = Infinity
  const hike = async ([x, z]) => {
    const { path, pos, flight } = await page.evaluate(([x, z]) => bay.walk(x, z), [x, z])
    if (flight > .07) console.log('air near', x, z, flight)
    air = Math.max(air, flight)
    for (const [a, y, b, u, h, v] of path) {
      gap = Math.max(gap, Math.abs(y - terrain(a, b) - .88))
      clearance = Math.min(clearance, h - terrain(u, v))
    }
    if (Math.abs(pos.y - terrain(pos.x, pos.z) - .88) > .17) throw Error('missed the ground at ' + [x, z, pos.y])
  }
  for (const [i, turn] of ascent.entries()) {
    if (i === 0) continue
    await hike(turn)
    if ([1, 3, 5, 6].includes(i)) await shot('climb-' + i)
  }
  console.log('summit', await page.evaluate(() => {
    const { g, input, tap, wait, need, seat } = bay
    const f = g.state.fling.foot
    const p = g.walker.pos
    const a = Math.atan2(seat.at.x - p.x, p.z - seat.at.z) - g.rig.yaw
    input.look(a / (.0022 * input.sensitivity), 0)
    wait(.39)
    need(f.visit.focus?.thing === seat.thing && g.moment.car === 'Sit',
      'missed bench ' + JSON.stringify([p, g.rig.yaw, seat.at, g.moment.car]))
    tap()
    wait(1.2)
    need(f.sitting?.settled && g.moment.car === 'Stand', 'seat not secure')
    wait(1)
    need(Math.sin(g.rig.yaw) < -.98, 'lookout facing away from the city')
    return g.ragdoll.limbs.pelvis.body.translation()
  }))
  await shot('clod-peak')
  await page.evaluate(() => { bay.tap(); bay.wait(.84) })
  for (const turn of ascent.slice(0, -1).reverse()) await hike(turn)
  console.log({ hz, air, gap, clearance })
  if (air > .3 || gap > .37 || clearance < .07) throw Error('lost footing or buried the lens')
  await shot('climb-finish')
  if (process.env.OUT) for (const [name, x, z, yaw, tilt] of [
    ['ridge-north', 776, -320, 0, -.10], ['ridge-south', 870, 292, 3.02, -.16],
    ['ridge-east', 1090, -108, 1.57, -.19], ['ridge-pines', 1160, -76, .2, 0],
    ['ridge-overlook', summit.x, summit.z, -1.74, .09], ['crevice', 631, -17.1, 1.76, .40],
    ['west-wall', -38, -8, -Math.PI / 2, -.29], ['north-wall', -5, -95, -.24, -.27],
    ['west-ridge', -50, -114, -1.55, -.21], ['forest-trail', 1098, -178, -.06, -.14],
  ]) {
    await page.evaluate(([x, y, z, yaw, tilt]) => {
      const { g, T, wait, input } = bay
      g.stroll(new T.Vector3(x, y + .18, z), yaw, false, () => {})
      wait(.5)
      input.look(0, tilt / (.0022 * input.sensitivity))
      wait(.6)
      bay.need(!g.guide.inside, 'viewpoint inside a building at ' + [x, z])
    }, [x, terrain(x, z), z, yaw, tilt])
    await shot(name)
  }
  const x = summit.x - 8, z = summit.z
  console.log('storm', await page.evaluate(([x, z, y, ground]) => {
    const { g, T, wait, need } = bay
    g.setting({ time: 'day', weather: 'storm' })
    g.stroll(new T.Vector3(x, y + .18, z), 1.6, false, () => {})
    wait(.42)
    clod.step(0)
    need(document.body.innerText.includes('Clod Peak'), 'district disappeared above 12 m')
    g.climate.strike(x + 8, z + 8)
    const height = g.climate.bolts.find(b => b.visible)?.position.y
    need(Math.abs(height - ground) < .01, 'lightning underground ' + [height, ground])
    return height
  }, [x, z, terrain(x, z), terrain(x + 8, z + 8)]))
  await shot('summit-storm')
})
