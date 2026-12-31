import assert from 'node:assert/strict'
import { launch, painted, ready } from './browser.mjs'

/** Park cars and place the walker before each scenario. All contact,
 * movement, hose limits and transfers then go through the game loop. */
export async function forecourt(hz, run) {
  const browser = await launch(), errors = []
  try {
    const page = await browser.newPage({ viewport: { width: 840, height: 470 }, hasTouch: true, isMobile: true })
    await ready(page, '?manual&q=low&blank', errors)
    const shot = async name => {
      if (!process.env.OUT) return
      await page.evaluate(() => clod.step(0))
      await painted(page)
      await page.screenshot({ path: process.env.OUT + '/' + name + '.png' })
    }
    await page.evaluate(hz => {
      const { game: g, input, step, THREE: T } = clod
      const { town } = g, { traffic, streets } = town.life
      const pad = { connected: true, id: 'Test pad', mapping: 'standard', axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
      navigator.getGamepads = () => [pad]
      const wait = (s = 1 / hz) => step(Math.round(hz * s), 1 / hz, false)
      const need = (ok, message) => { if (!ok) throw Error(message) }
      const until = (test, s, message) => {
        for (let i = 0; i < hz * s && !test(); i++) wait()
        need(test(), message)
      }
      const tap = (key = 'KeyE') => { input.press(key); input.release(key); wait() }
      const pressB = () => { pad.buttons[1].pressed = true; wait(); pad.buttons[1].pressed = false; wait() }
      const buttons = () => [...document.querySelectorAll('.thumb')].filter(b => b.checkVisibility()).map(b => b.textContent)
      const move = (key, s) => { input.press(key); wait(s); input.release(key); wait(.22) }
      const stand = (x, z, heading = 0) => {
        g.stroll(new T.Vector3(x, .18, z), heading, false, () => {})
        wait(.44)
        return g.state.fling.foot
      }
      const park = (car, x, z, yaw = Math.PI) => {
        car.body.setTranslation({ x, y: car.spec.axles.truck ? .98 : .83, z }, true)
        car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), true)
        car.body.setLinvel(new T.Vector3(), true)
        car.body.setAngvel(new T.Vector3(), true)
        car.sync()
        wait(.16)
      }
      const start = ({ depot = 0, pump = 2, model = 'Family hatchback', device = 'keys', gap = .57, z, fuel = 0, yaw } = {}) => {
        bot.clean()
        input.flush()
        input.use(device)
        g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
        g.play('roam')
        for (const d of traffic.drivers) d.car.leave()
        traffic.most = 0
        streets.tick = Infinity
        for (const c of streets.people) c.actor.leave()
        wait(.22)
        const station = town.stations[depot]
        const p = station.pumps.find(p => p.number === pump)
        const car = town.parked.find(c => c.name === model)
        const tank = car.spec.axles.tank
        if (tank) tank.litres = fuel
        const heading = -p.side * Math.PI / 2
        park(car, station.place.x, z ?? p.rack.z + p.side * 1.24, yaw ?? (p.side < 0 ? Math.PI : 0))
        const foot = stand(p.rack.x + p.side * gap, p.rack.z, heading)
        return { station, p, car, tank, foot, f: foot.fuel }
      }
      window.bay = { g, input, T, town, pad, hz, wait, need, until, tap, pressB, move, buttons, stand, park, start }
    }, hz)
    await run(page, shot)
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
