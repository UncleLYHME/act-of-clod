// Walk the markings on Excess Avenue. Then freeze the tram and drive
// the longest traffic vehicle in from each direction at the ring road.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { ROADS } from '../src/life/roads.ts'
import { BAKERY_ZEBRA, CROSS, LOOP } from '../src/world/layout.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 800, height: 480 })
try {
  const walks = await page.evaluate(bakery => {
    const { game: g, THREE: T, input, step } = clod
    const { traffic, streets } = g.town.life
    const rows = []
    // Leave all the parked cars and street furniture in place.
    // Keep passing drivers and pedestrians out of these walks.
    for (const centre of [bakery, -2]) for (const offset of [0, -.8, .8]) for (const side of [1, -1]) {
      bot.clean()
      g.play('roam')
      traffic.most = 0
      for (const d of traffic.drivers) d.car.leave()
      for (const p of streets.people) p.actor.leave()
      const z = centre + offset, yaw = -side * Math.PI / 2
      g.walker.start(new T.Vector3(side * 6.36, .14, z), yaw, false)
      g.rig.onFoot(g.walker.pos, yaw)
      step(8, 1 / 60, false)
      input.press('KeyW')
      step(218, 1 / 60, false)
      input.release('KeyW')
      const p = g.walker.pos
      rows.push({ z, side, x: p.x, drift: Math.abs(p.z - z), onFoot: g.walker.on })
    }
    return rows
  }, BAKERY_ZEBRA)
  for (const w of walks) assert.ok(w.onFoot && w.x * w.side < -6 && w.drift < .1, 'blocked crossing ' + JSON.stringify(w))
  console.log('PASS walked both ways across both avenue crossings, centre and edges')

  const names = ['harbourFromWest', 'harbourFromEast', 'fairFromWest', 'fairFromEast']
  const approaches = names.map(name => {
    const road = ROADS[name]
    for (let s = road.length - 25; s > 0; s -= .05) {
      const p = road.at(s)
      if (Math.abs(p.z - CROSS) >= 29 && Math.abs(Math.abs(p.x) - LOOP.x) < 4) return { name, s, x: Math.sign(p.x) * LOOP.x }
    }
    throw Error(name + ' has no approach')
  })
  const stops = await page.evaluate(({ approaches, cross }) => {
    bot.clean()
    const { game: g, step } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(7)
    const { traffic, streets } = g.town.life
    streets.step = () => {}
    for (const c of streets.people) c.actor.leave()
    g.town.movers.step = () => {}
    const tram = g.town.movers.tram
    const park = x => {
      const p = { x, y: tram.home.p.y, z: cross }
      tram.body.setTranslation(p, true)
      tram.body.setNextKinematicTranslation(p)
    }
    const stops = []
    let approach
    for (const { name, s, x } of approaches) {
      park(x)
      traffic.cast({
        pick: () => name,
        range: (a, b) => a === 8 ? s : b,
        chance: () => false,
      }, .1, false)
      const road = traffic.drivers.find(d => d.car.driving).car.road
      for (const d of traffic.drivers) { d.car.leave(); d.due = 1e5 }
      const d = traffic.drivers.at(-1), car = d.car
      approach = { road, s, d, x }
      car.enter(road, s, 11.5)
      wait(270)
      if (car.v > .1 || !d.hold || !car.driving) throw Error(name + ' did not stop ' + [car.at.x, car.at.z, car.v, d.hold])
      stops.push(+((Math.abs(car.at.z - cross) - car.long) - 10.2).toFixed(3))
      const start = car.s
      park(0)
      wait(180)
      if (car.s - start < 11 || !car.driving) throw Error(name + ' never rejoined the road')
    }
    const { road, s, d, x } = approach, { car } = d
    const { THREE, input } = clod
    car.leave()
    const signal = traffic.crossings.find(c => c.x === x)
    const press = (c, b) => {
      const p = b.thing.home.p, bank = Math.sign(p.z - cross)
      g.stroll(new THREE.Vector3(p.x, .18, p.z + bank * .86), bank === 1 ? 0 : Math.PI, false, () => {})
      wait(33)
      input.press('KeyQ')
      input.release('KeyQ')
      wait(8)
      if (c.waiting) throw Error('Button pressed on approach')
      wait(9)
      if (!c.waiting || c.walk) throw Error('No request or no wait ' + JSON.stringify(p))
    }
    for (const c of traffic.crossings) for (const b of c.beacons) {
      press(c, b)
      c.reset()
    }
    const b = signal.beacons[0]
    // A van in the junction must finish its turn before we get a green.
    car.enter(road, s + 18.5, 5.2)
    d.pace = 5.2
    press(signal, b)
    wait(55)
    if (!signal.waiting || signal.walk || !traffic.on.has(d)) throw Error('Walked into a van')
    for (let j = 0; !signal.walk && j < 390; ++j) wait()
    if (!signal.walk || traffic.on.has(d)) throw Error('No walk after van')
    car.leave()
    car.enter(road, s, 11.5)
    d.pace = 11.5
    const near = Math.sign(b.thing.home.p.z - cross)
    g.stroll(new THREE.Vector3(x, .1, cross + near * 9), 0, false, () => {})
    wait(482)
    const clearance = Math.abs(car.at.z - cross) - car.long - 10.2
    if (!signal.walk || car.v > .1 || !d.hold || clearance < .18) throw Error('Did not yield to walker ' + [signal.walk, car.v, d.hold, clearance])
    g.stroll(new THREE.Vector3(x + 7, .1, cross + near * 9), 0, false, () => {})
    wait(160)
    if (signal.waiting || car.v < 3) throw Error('Held after walker left ' + car.v)
    return stops
  }, { approaches, cross: CROSS })
  assert.deepEqual(errors, [])
  console.log('Bumper clearance (m)', stops)
  for (const gap of stops) assert.ok(gap > .16 && gap < 2)
} finally { await browser.close() }
