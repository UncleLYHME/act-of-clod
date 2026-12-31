// At each kerb, wait for two approaching vans, then walk the full width
// with the normal walking controls. Neither driver may inch through.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { ROADS } from '../src/life/roads.ts'
import { ZEBRAS } from '../src/world/streets/plan.ts'
import { CROSS, LOOP } from '../src/world/layout.ts'

const cases = ZEBRAS.map((mark, i) => {
  const routes = mark.z < CROSS ? ['harbourFromEast', 'harbourFromWest'] : ['fairFromWest', 'fairFromEast']
  const vans = routes.map(name => {
    const road = ROADS[name]
    let s = 0, best = Infinity
    for (let at = 18; at < road.length - 16; at += .0625) {
      const { x, z } = road.at(at)
      const r = Math.hypot(x - mark.x, z - mark.z)
      if (r < best) { best = r; s = at }
    }
    assert.ok(best < 2.39, JSON.stringify({ mark, name, best }))
    return { name, s: s - 14 }
  })
  return { ...mark, side: i % 2 ? -1 : 1, vans }
})
const { page, browser, errors } = await open('?manual&q=low&blank', { width: 800, height: 480 })
try {
  const stats = await page.evaluate(({ cases, edge }) => {
    bot.clean()
    const { game: g, input, step, THREE } = clod
    const wait = (n = 1) => step(n, 1 / 30, false)
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(6)
    const { traffic, streets } = g.town.life
    streets.step = () => {}
    for (const c of streets.people) c.actor.leave()
    g.town.movers.step = () => {}
    g.town.movers.tram.remove()
    const roads = {}
    for (const { vans } of cases) for (const { name } of vans) {
      if (roads[name]) continue
      traffic.cast({ pick: () => name, range: (a, b) => a === 8 ? 90 : b, chance: () => false }, .1, false)
      roads[name] = traffic.drivers.find(d => d.car.driving).car.road
    }
    for (const d of traffic.drivers) { d.car.leave(); d.due = 1e5 }
    const drivers = traffic.drivers.slice(-2), results = []
    for (const { x, z, across, side, vans } of cases) {
      const p = g.walker.pos
      const check = (ok, why) => {
        if (!ok) throw Error(why + ' ' + JSON.stringify({ x, z, side, p, drivers: drivers.map(({ car: c }) => [c.spot, c.v, c.ahead?.name]) }))
      }
      const at = new THREE.Vector3(x + (across ? 0 : side * edge), .08, z + (across ? side * edge : 0))
      g.stroll(at, across ? (side > 0 ? 0 : Math.PI) : -side * Math.PI / 2, false, () => {})
      wait(12)
      for (const [i, d] of drivers.entries()) {
        d.pace = 11.5
        d.back = d.waited = 0
        d.car.enter(roads[vans[i].name], vans[i].s, d.pace)
      }
      wait(85)
      const stopped = drivers.map(({ car }) => car.s)
      for (const { car } of drivers) {
        const nose = Math.abs(across ? car.at.x - x : car.at.z - z) - car.long
        check(car.driving && !car.v && nose >= 2 && nose < 3.1, 'Van missed the line')
        results.push(nose)
      }
      input.press('KeyW')
      wait(81)
      check(drivers.every(({ car }, i) => Math.abs(car.s - stopped[i]) < .08), 'Pulled away early')
      // Stop on the far pavement. Walking into the spring gate at
      // Duck & Cover bounces us towards the street for a second crossing.
      for (let n = 0; n < 25 && (across ? z - p.z : x - p.x) * side < 6.15; n++) wait()
      input.release('KeyW')
      wait(62)
      check(g.walker.on && (across ? z - p.z : x - p.x) * side > 5.93, 'Stranded in traffic')
      check(drivers.every(({ car }, i) => car.s - stopped[i] > 9), 'Failed to restart')
      for (const { car } of drivers) car.leave()
      wait(2)
    }
    return { roads: cases.length, approaches: results.length, shortest: Math.min(...results), longest: Math.max(...results) }
  }, { cases, edge: LOOP.half + .62 })
  assert.deepEqual(errors, [])
  console.log('PASS', stats)
} finally { await browser.close() }
