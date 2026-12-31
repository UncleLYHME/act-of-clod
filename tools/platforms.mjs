// Physical clearance along the track and both landings of every elevator.
// The player starts on the pavement. All trips use the walker and the lift.
import { forecourt } from './forecourt.mjs'
import { rider } from './rail-rider.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await rider(page)
  console.log('route samples', await page.evaluate(() => {
    const { g, T, lines, need } = bay
    const { physics } = g, q = new T.Quaternion()
    let count = 0
    const check = (name, x, y, z, ignore) => {
      let hit
      physics.world.intersectionsWithShape({ x, y, z }, q, g.walker.capsule.shape, collider => {
        const owner = physics.ownerOf(collider)
        if (owner?.kind === 'thing' && !ignore(owner.thing)) {
          hit = owner.thing.name
          return false
        }
        return true
      })
      need(!hit, name + ' obstructed by ' + hit + ' at ' + [x, y, z])
      ++count
    }
    const approach = o => / lift|Safety gate| train/.test(o.name) || o.cover === 'people'
    const clearance = o => / train|viaduct/.test(o.name)
    for (const line of lines) {
      const { floor, across } = line
      for (const { name, at, lift: { x, z }, side } of line.stops) {
        const a = across ? 0 : -side, b = across ? -side : 0
        for (const m of [.1, .7, 1.52, 2.42, 3.32])
          check(name, x + m * a, .908, z + m * b, approach)
        for (let u = 1.71; u < 7.73; u += .3) {
          const px = u > 4.6 && across ? at : x, pz = u > 4.6 && !across ? at : z
          check(name, px + u * a, floor + .93, pz + u * b, approach)
        }
      }
      for (let t = line.start + 1; t < line.end - 1; t += .59) {
        for (const e of [0, -.979, .979]) for (const y of [.24, 2.139]) {
          const axis = line.axis + e
          check(line.name, across ? t : axis, floor + y, across ? axis : t, clearance)
        }
      }
    }
    return count
  }))
  for (let line = 0; line < 3; line++) {
    console.log('street to station and back', await page.evaluate(line => {
      const { lines, town, stand, walk, info, until, p, w, need } = bay
      const { stops, floor, across } = lines[line]
      let n = 0
      for (const { name, lift: { x, z }, side } of stops) {
        const shaft = town.east.transit.trains[line].platforms[n++].lift
        const a = across ? 0 : -side, b = across ? -side : 0
        const along = m => walk(x + m * a, z + m * b)
        const arrive = target => until(() => shaft.floor === target && shaft.door === 1,
          7, name + ' failed to reach floor ' + target + ' at ' + info())
        stand(x + 2.93 * a, z + 2.93 * b, Math.atan2(-a, b))
        arrive(0)
        along(0)
        arrive(1)
        need(w.underfoot === shaft.body, name + ' lost lift ' + info())
        along(2.67)
        need(w.grounded && Math.abs(p.y - floor - .88) < .04, name + ' missed platform ' + info())
        along(0)
        arrive(0)
        along(2.67)
        need(w.grounded && p.y < .97, name + ' missed pavement ' + info())
      }
      return n
    }, line))
  }
  await shot('last-station')
})
