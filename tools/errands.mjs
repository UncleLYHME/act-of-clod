// Let pedestrians follow an ordinary circuit at the edge of the city.
// Sample the physical shoulders, not just the lines between waypoints.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const detail = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, THREE: T } = clod
    const { town, physics, walker: w } = g
    const advance = (n = 1) => step(n, 1 / 30, false)
    const need = (ok, message) => { if (!ok) throw Error(message) }
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    advance(8)
    // Stand to one side. The player can pass the porter in either direction.
    g.stroll(new T.Vector3(-57.81, .12, -129.36), Math.PI, false, () => {})
    const { people } = town.districts.rounds
    const porter = people.find(p => p.actor.thing.name === 'Grain porter')
    const staff = people.filter(p => ['Grain porter', 'Miller', 'Weigh clerk', 'Field hand'].includes(p.actor.thing.name))
    const probe = new w.shape.constructor(.418, .246)
    const upright = { x: 0, y: 0, z: 0, w: 1 }
    const visited = new Set()
    let first = false, delivered = 0, carried = 0, empty = 0, close = Infinity
    const start = w.pos.clone()
    for (let i = 0; i < 440; ++i) {
      advance(3)
      for (const { actor: a } of staff) {
        need(a.up, 'worker fell on a clear route ' + a.thing.name)
        physics.world.intersectionsWithShape(a.at, upright, probe, c => {
          const owner = physics.ownerOf(c)
          if (c.isSensor() || owner?.kind !== 'thing' || owner.thing === a.thing) return true
          throw Error(a.thing.name + ' walked into ' + owner.thing.name + ' at ' + JSON.stringify(a.at))
        })
      }
      const p = porter.actor
      close = Math.min(close, p.at.distanceTo(w.pos))
      visited.add(porter.index)
      if (p.fig.prop === 'sack' && p.at.x > -60) first = true
      if (first && p.at.x > -56 && p.fig.prop === 'none') { first = false; delivered++ }
      if (p.act === 'walk' && p.at.x > -62 && p.at.x < -58) {
        if (p.fig.prop === 'sack') carried++
        else empty++
      }
    }
    need(delivered >= 1 && carried > 10 && empty > 10 && visited.size === porter.round.stops.length,
      'incomplete round ' + JSON.stringify({ delivered, carried, empty, stops: [...visited], pos: porter.actor.at }))
    need(close < 1.6 && close > .57 && w.pos.distanceTo(start) < .15, 'pushed the visitor ' + close)
    town.reset()
    advance(2)
    need(porter.index === 0 && porter.actor.fig.prop === 'none' && porter.actor.up, 'restart left a delivery in progress')
    need(people.every(p => p.index === 0 && p.from === p.round.stops.length - 1), 'reset lost the inbound leg')
    g.stroll(new T.Vector3(-97.24, .27, -111.05), Math.PI / 2, false, () => {})
    const runner = people.find(p => p.actor.thing.name === 'Parkway runner' && p.actor.at.x < 0 && p.actor.at.z < 0)
    advance(151)
    const a = runner.actor
    need(a.act === 'run' && runner.index === 1 && a.at.z < -100, 'did not start a long run')
    a.thing.loosen()
    advance(129)
    const rise = a.at.clone()
    advance(60)
    need(a.up && a.act === 'run' && a.at.z - rise.z > 4.5, 'gave up after a fall on the path')
    // Hit the same obstruction timeout as a parked van, without
    // depending on which side of it the walker tries first.
    runner.walk.stuck = 2.1
    advance(21)
    need(runner.index === 0 && a.at.z > -110, 'did not turn back along the blocked leg')
    a.thing.loosen()
    advance(129)
    const back = a.at.clone()
    advance(39)
    need(a.up && a.act === 'run' && a.at.z < back.z - 3, 'abandoned the return leg after a fall')
    return { people: people.length, stops: visited.size, delivered, close }
  })
  assert.deepEqual(errors, [])
  console.log('Street workers', detail)
} finally {
  await browser.close()
}
