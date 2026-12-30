// On foot between the broken pane and the glassworks. The same
// workers, town and workshop fixtures come from glassworks.mjs.
import assert from 'node:assert/strict'
import { makeRng } from '../src/core/math.ts'
import { onRoad } from '../src/life/pavement.ts'
import { LOOP } from '../src/world/layout.ts'

export async function streetChecks(page) {
  // A wreck interrupted the errand on the zebra crossing. Hold the rest
  // of the town still to separate the worker's decision from the next car.
  const crossing = await page.evaluate(() => {
    const { b, town, square, breakIt } = works
    const { streets } = town.life
    const step = () => { b.site.time += .05; b.step(.05) }
    square()
    breakIt()
    for (let i = 0; i < 160 && b.job.kind !== 'fetch'; i++) step()
    if (b.job.kind !== 'fetch') throw Error('road errand')
    const [first, second] = b.crew.map(p => p.actor)
    first.at.set(3.18, .88, -1.62)
    second.at.set(-.96, .88, -2)
    first.place()
    second.place()
    second.thing.loosen()
    const last = first.at.clone()
    let stride = 0
    for (let i = 0; i < 65; i++) {
      step()
      stride = Math.max(stride, first.at.distanceTo(last))
      last.copy(first.at)
    }
    const clear = first.at.x > 5.3 && !second.up && stride < .17
    second.down = 16
    step()
    // Both entrances are unavailable. The second worker still needs
    // to leave the road before waiting for the shop to reopen.
    for (const bay of town.glassworks.bays) b.collection.avoid.set(bay.door, b.site.time + 12)
    for (let i = 0; i < 80; i++) step()
    const both = first.at.x > 5.3 && second.at.x < -5.3
    const coming = streets.coming
    let looked = false, waited = true, crossed = false
    try {
      streets.coming = () => { looked = true; return true }
      for (let i = 0; i < 245; i++) {
        step()
        if (first.at.x < 4.95 || second.at.x > -4.95 || Math.min(first.at.z, second.at.z) < -3.95) waited = false
      }
      streets.coming = () => false
      for (let i = 0; i < 360 && !crossed; i++) { step(); crossed = Math.max(first.at.z, second.at.z) < -12.1 }
    } finally { streets.coming = coming }
    return { clear, both, looked, waited, crossed }
  })
  assert.deepEqual(crossing, { clear: true, both: true, looked: true, waited: true, crossed: true })
  console.log('PASS step out of traffic after a knock, wait on the kerb, cross when clear')

  const secondHit = await page.evaluate(loop => {
    const { b, square, breakIt } = works
    square()
    breakIt()
    const [a, c] = b.crew.map(p => p.actor)
    a.at.set(3.18, .88, -1.62)
    c.at.set(loop.x, .88, 27)
    a.place()
    c.place()
    const step = () => { b.site.time += .05; b.step(.05) }
    for (let i = 0; i < 6; i++) step()
    // One worker was heading east but landed on the west pavement.
    a.thing.loosen()
    step()
    a.thing.body.setTranslation({ x: -5.55, y: 1, z: -2 }, true)
    a.down = 16
    for (let i = 0; i < 47; i++) step()
    const safe = a.up && a.at.x < -5.3 && c.at.x > loop.x + loop.half + .28
    const { streets } = b, coming = streets.coming
    let looked = false, waited = true
    try {
      streets.coming = x => { if (Math.abs(x - loop.x) < loop.half) looked = true; return true }
      for (let i = 0; i < 170; i++) { step(); if (c.at.x < loop.x + loop.half) waited = false }
      streets.coming = () => false
      for (let i = 0; i < 260 && c.at.x >= loop.x - loop.half; i++) step()
    } finally { streets.coming = coming }
    return [safe, looked, waited, c.at.x < loop.x - loop.half]
  }, LOOP)
  assert.deepEqual(secondHit, [true, true, true, true])
  console.log('PASS stay on the new pavement after a second hit and look before crossing the ring road')

  // A police chase left the two workers on opposite sides of the road.
  // Park the wreck across the zebra after the pavement map was built.
  const detour = await page.evaluate(() => {
    const { b, town, square, breakIt } = works
    square()
    breakIt()
    const [east, west] = b.crew.map(p => p.actor)
    east.at.set(5.55, 1, 5.58)
    west.at.set(-5.55, 1, -2)
    east.place()
    west.place()
    // No moving traffic in this test. Only the van blocks the crossing.
    const { director, traffic } = town.life
    for (const d of traffic.drivers) d.car.leave()
    town.movers.tram.remove()
    const van = director.all.find(h => h.id === 'chase').van.thing
    van.appear(new clod.THREE.Vector3(0, van.home.p.y, -2))
    van.loosen()
    b.site.physics.meet()
    const outside = () => Math.max(west.at.z, east.at.z) > -40
    let gap = false
    for (let i = 0; i < 900 && outside(); i++) {
      const last = west.at.clone()
      b.site.time += .05
      b.step(.05)
      if (last.distanceTo(west.at) > .17 || west.at.z > -40 && west.at.x > -4.95) throw Error('left the west pavement')
      if (west.at.z < -26.1 && west.at.z > -27.4 && west.at.x < -5.9) gap = true
    }
    return { passedBench: gap, reachedPlaza: !outside(), wreck: van.state }
  })
  assert.deepEqual(detour, { passedBench: true, reachedPlaza: true, wreck: 'loose' })
  console.log('PASS the glaziers reached the plaza on opposite pavements with the crossing blocked')

  // Gary broke the sheet on the bakery crossing and stayed to watch.
  // The straight walk cuts his shoulder but there is room by the windows.
  const watching = await page.evaluate(() => {
    const { b, square, breakIt, stand, g } = works
    square()
    breakIt()
    stand(-6.72, 30.77)
    const [near, far] = b.crew.map(p => p.actor)
    near.at.set(-7.39, 1, 31.15)
    far.at.set(-7.12, 1, 27.46)
    near.place()
    far.place()
    const visitor = g.walker.pos
    let closest = Infinity
    for (let i = 0; i < 320 && near.at.z > 22; i++) {
      const last = near.at.clone()
      b.site.time += .05
      b.step(.05)
      if (near.at.distanceTo(last) > .17) throw Error('jumped past the player')
      closest = Math.min(closest, Math.hypot(near.at.x - visitor.x, near.at.z - visitor.z))
    }
    return { passed: near.at.z <= 22, closest, retries: b.collection.avoid.size }
  })
  assert.ok(watching.passed && watching.closest >= .73 && !watching.retries, JSON.stringify(watching))
  console.log('PASS walked round the player without giving up on a clear shop door')

  // Throw one carrier clear of the pavement network. Leave the town
  // still while they negotiate the service lane behind the buildings.
  const stranded = await page.evaluate(() => {
    const { b, town, fresh, breakIt } = works
    fresh()
    breakIt()
    const { actor } = b.crew[0], { map } = town.life.streets
    const distance = () => {
      const { x, z } = actor.at, c = map.corner(map.nearest(x, z))
      return Math.hypot(c.x - x, c.z - z)
    }
    actor.at.set(33, 1, 28)
    actor.place()
    if (distance() <= 16) throw Error('not far enough from a corner')
    let longest = 0
    const last = actor.at.clone()
    for (let k = 0; k < 900 && distance() > 1.3; k++) {
      b.site.time += .05
      b.step(.05)
      longest = Math.max(longest, last.distanceTo(actor.at))
      last.copy(actor.at)
    }
    return [distance() <= 1.3, longest < .17, b.job.kind]
  })
  assert.deepEqual(stranded, [true, true, 'fetch'])
  console.log('PASS a carrier stranded beyond the gardens walked back onto the pavement')

  // Keep the actual starts as well as the seeds. Adding a pavement
  // corner can change where the same pair start their next job.
  const { starts, distance } = await page.evaluate(`(() => {
    const { fresh, b } = works
    fresh()
    const { site } = b, before = site.rng, starts = [], distance = []
    try {
      const walk = () => {
        const start = b.at.clone()
        let turns = 0
        for (let j = 0; j < 500 && b.at.distanceTo(start) < 5; j++) {
          const swapped = b.swapped, last = b.at.clone()
          b.step(.05)
          if (last.distanceTo(b.at) > .17) throw Error('jumped out of the gap')
          if (b.swapped !== swapped) turns++
        }
        if (turns > 5) throw Error('kept swapping ends at ' + start.toArray())
        distance.push(b.at.distanceTo(start))
      }
      for (const i of [12, 23, 37, 47, 55, 69, 136, 157]) {
        site.rng = (${makeRng})(i * 39281)
        b.cast(site.rng, true)
        starts.push(b.front, b.back)
        walk()
      }
      for (const [i, x, z, u, v] of [
        [12, 8.7, -29.039, 5.871, -31.723], [23, -7.125, -21.567, -4.296, -24.251],
        [37, -5.55, -35.017, -5.55, -31.117], [47, -5.55, 5.581, -5.55, 1.681],
        [55, 11.8, -12.5, 7.9, -12.5], [12, -8.6, 17.71, -6.848, 14.225],
      ]) {
        site.rng = (${makeRng})(i * 39281)
        b.cast(site.rng, true)
        b.trail = []
        b.push(x, z)
        b.push(u, v)
        b.s = 3.8
        b.pose(...b.ends(b.s), 0)
        walk()
      }
      return { starts, distance }
    } finally { site.rng = before }
  })()`)
  for (const [x, z] of starts) assert.ok(!onRoad(x, z), 'started in traffic at ' + [x, z])
  assert.ok(distance.every(d => d >= 5), 'boxed in or turning on the spot ' + distance)
  console.log('PASS started off the road and carried each pane at least five metres')
}
