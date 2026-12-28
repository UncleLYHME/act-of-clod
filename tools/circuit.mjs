// Drive from the normal walk-up start to the tramway, complete a lap on
// the outside lane and come back. Nothing sets the body pose or velocity.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { LOOP } from '../src/world/layout.ts'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 900, height: 504 })
try {
  const report = await page.evaluate(loop => {
    const { game: g, input, step } = clod, w = g.walker
    const wait = n => step(n, 1 / 60, false)
    const tap = key => { input.press(key); input.release(key); wait(1) }
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(8)
    const { streets, traffic } = g.town.life
    // Isolate permanent obstructions. Live traffic has separate tests.
    streets.step = () => {}
    for (const c of streets.people) c.actor.leave()
    traffic.most = 0
    for (const d of traffic.drivers) d.car.leave()
    g.town.movers.tram.remove()
    wait(4)
    tap('KeyC')
    bot.transfer(true)
    const driver = g.state.fling.foot.drive
    const start = w.pos.clone(), p = w.pos
    const fmt = () => [p.x, p.y, p.z, w.yaw, w.vel.length()].map(n => +n.toFixed(2))
    if (!driver.car) throw new Error('No car at ' + fmt())
    const path = []
    let x = start.x, z = start.z
    // Record the path every half metre, so steering can look 6 m ahead.
    const line = (u,v) => {
      const n = Math.ceil(Math.hypot(u - x, v - z) * 2)
      for (let i = 1; i <= n; i++) path.push([x + (u - x) * i / n, z + (v - z) * i / n])
      x = u; z = v
    }
    const turn = (cx, cz, r, a, da) => {
      for (let i = 1; i <= 64; i++) {
        const t = a + i * da / 64
        line(cx + Math.cos(t) * r, cz + Math.sin(t) * r)
      }
    }
    const { north: N, south: S, x: X, bend: R } = loop
    const k = Math.PI / 2, L = X - R, D = R + 2
    line(1.48, 30)
    line(1.56, 24)
    line(1.56, -2.7)
    turn(9.56, -2.7, 8, Math.PI, k)
    line(X - 6, -10.7)
    turn(X - 6, -2.7, 8, -k, k)
    const enter = path.length
    line(X + 2, S - R)
    turn(L, S - R, D, 0, k)
    line(-L, S + 2)
    turn(-L, S - R, D, k, k)
    line(-X - 2, N + R)
    turn(-L, N + R, D, Math.PI, k)
    line(L, N - 2)
    turn(L, N + R, D, -k, k)
    line(X + 2, -13.3)
    const away = path.length
    turn(X - 6, -13.3, 8, 0, k)
    line(9.5, -5.3)
    turn(9.5, 2.7, 8, -k, -k)
    line(1.5, 38)
    let n = 0, distance = 0, worst = 0, ticks = 0, stuck = 0, peak = 0
    const trace = []
    while (n < path.length - 5 && ++ticks < 4800) {
      const before = p.clone(), speed = w.vel.length()
      let best = Infinity, next = n
      for (let j = n; j < Math.min(path.length, n + 40); j++) {
        const d = Math.hypot(path[j][0] - p.x, path[j][1] - p.z)
        if (d < best) { best = d; next = j }
      }
      n = next
      if (ticks % 90 === 0) trace.push(fmt())
      if (!driver.car || best > 5 || stuck > 55) throw new Error('Stopped at waypoint ' + n + ' ' + fmt() + ' target ' + path[n] + ' last ' + JSON.stringify(trace.slice(-3)))
      if (n > enter && n < away) worst = Math.max(worst, best)
      const fast = n > enter + 24 && n < away - 55
      const target = path[Math.min(path.length - 1, n + (fast ? 17 : 12))]
      const angle = Math.atan2(target[0] - p.x, target[1] - p.z) - w.yaw
      const turn = Math.atan2(Math.sin(angle), Math.cos(angle))
      const stick = input.stick
      stick.x = -Math.max(-1, Math.min(1, turn * (fast ? 2.58 : 3.35)))
      stick.y = speed < (fast ? 13 : 7.7) ? 1 : 0
      if (!fast && speed > 8.4) input.press('Space')
      else input.release('Space')
      wait(3)
      peak = Math.max(peak, speed)
      distance += before.distanceTo(p)
      stuck = speed < .48 ? stuck + 1 : 0
    }
    input.stick.x = input.stick.y = 0
    input.press('Space')
    wait(84)
    input.release('Space')
    const end = fmt(), travelled = Math.round(distance)
    if (ticks >= 4800 || start.distanceTo(p) > 9 || travelled < 925 || worst > 2.8) throw new Error(JSON.stringify({ ticks, travelled, end, worst, trace }))
    tap('KeyC')
    bot.transfer(false)
    wait(15)
    if (driver.car || !w.on || !w.grounded) throw new Error('Could not get out after the lap')
    return { travelled, seconds: ticks / 20, peak: +peak.toFixed(1), deviation: +worst.toFixed(2), end }
  }, LOOP)
  assert.deepEqual(errors, [])
  console.log('PASS', report)
} finally { await browser.close() }
