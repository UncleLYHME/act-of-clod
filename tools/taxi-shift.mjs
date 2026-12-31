// Board each cab at its actual door. Follow the same arrow a player
// sees from the kerb to the first rank and across the river without moving the cab by hand.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 864, height: 486 })
try {
  const trips = await page.evaluate(({ long, reverse }) => {
    const { game: g, input, step, THREE: T } = clod
    const { town, walker, guide } = g, taxi = town.districts.taxi
    // Exercise both orders of the paired calls deterministically.
    taxi.rng.chance = () => reverse
    const stop = guide.places.find(a => a.symbol === 'taxi')
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = key => { input.press(key); input.release(key); wait() }
    const held = new Set()
    const set = (key, down) => {
      if (down && !held.has(key)) { input.press(key); held.add(key) }
      if (!down && held.delete(key)) input.release(key)
    }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ at: walker.pos, rank: taxi.current?.name,
        progress: taxi.progress, driving: g.state.fling.foot.drive.car?.name, pinned: guide.target?.symbol, aim: guide.trail?.aim, prompt: document.querySelector('.tally').textContent }))
    }
    const board = car => {
      bot.clean()
      input.flush()
      input.use('keys')
      town.life.wild = false
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      town.life.streets.tick = Infinity
      for (const n of town.life.streets.people) n.actor.leave()
      wait(34)
      const p = taxi.destinationFor(null, car.home.p).clone()
      const normal = new T.Vector3(1, 0, 0).applyQuaternion(car.body.rotation())
      g.stroll(p, Math.atan2(normal.x, -normal.z), false, () => {})
      wait(42)
      need(guide.door(stop).distanceTo(p) < .03, 'wrong cab')
      tap('KeyC')
      bot.transfer(true)
      wait(21)
      need(g.state.fling.foot.drive.car === car, 'boarded a different vehicle')
      need(guide.target === stop && guide.driveUp && !guide.stamped(stop), 'no fresh shift')
      return g.state.fling.foot.drive
    }
    const follow = (car, driver) => {
      const rank = taxi.current, p = walker.pos
      let distance = 0, last = p.clone()
      for (let tick = 0; tick < 4700 && Math.hypot(p.x - rank.x, p.z - rank.z) >= 1.4; tick++) {
        const trail = guide.trail
        need(driver.car === car && trail && !trail.park, 'lost the driving pin')
        const { aim, metres } = trail
        const angle = Math.atan2(aim.x - p.x, aim.z - p.z) - walker.yaw
        const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
        const speed = walker.vel.length()
        const limit = metres < 12 ? 4.2 : Math.abs(turn) > .50 ? 4.5 : Math.abs(turn) > .28 ? 7.2 : 10.1
        const next = turn - car.body.angvel().y * .12
        set('KeyA', next > .054)
        set('KeyD', next < -.054)
        set('KeyW', speed < limit - .1)
        set('Space', speed > limit + 1.6)
        step(1, 1 / 30, false)
        distance += Math.hypot(p.x - last.x, p.z - last.z)
        last.copy(p)
      }
      for (const key of held) set(key, false)
      set('Space', true)
      wait(60)
      set('Space', false)
      need(taxi.serviceBay === rank && !guide.trail.metres, 'could not park with the traffic')
      need(!car.spec.axles.wear.damaged, 'route damaged the cab')
      return Math.round(distance)
    }
    const [downtown, plaza] = town.parked.filter(c => c.spec.axles?.meter)
    follow(plaza, board(plaza))
    const drive = board(downtown)
    follow(downtown, drive)
    const legs = [], meter = downtown.spec.axles.meter
    const count = long ? taxi.riders.size : 4
    for (let i = 1; i <= count; i++) {
      if (i % 4 === 1) downtown.spec.axles.tank.fill(Infinity)
      const from = taxi.current
      tap('KeyF')
      wait(284)
      need(taxi.hired === downtown && taxi.current !== from && meter.fare === 60, 'failed pickup')
      const to = taxi.current
      const distance = follow(downtown, drive)
      const cost = meter.fare
      need(distance > 90 && Math.abs(60 + 5 * Math.floor(Math.min(distance, taxi.trip.fare.limit) / 4) - cost) <= 5, 'meter missed the drive')
      tap('KeyF')
      wait(230)
      const paid = g.state.fling.claim.lines.filter(l => l.text.startsWith('Taxi fare'))
      need(paid.length === i && paid.at(-1).amount === cost + 75, 'lost tip or wrong amount')
      need(!taxi.hired && meter.fare === null && taxi.paid.size === i, 'stale booking')
      need(guide.stamped(stop) === (i >= 4), 'incorrect stamp')
      need(i === taxi.riders.size ? !guide.target && !taxi.current : guide.target === stop && taxi.current === to, 'stale pin')
      legs.push({ from: from.name, to: to.name, distance, meter: cost, paid: paid.at(-1).amount })
    }
    need(legs.some(l => l.from === 'Ferry' && l.distance > 200), 'no fare across the river')
    return legs
  }, { long: process.argv.includes('--drive'), reverse: process.argv.includes('--reverse') })
  assert.deepEqual(errors, [])
  console.table(trips)
} finally { await browser.close() }
