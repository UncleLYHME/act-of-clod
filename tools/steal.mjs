// node tools/steal.mjs [60] — a driver, their passengers and one continuous car.
import assert from 'node:assert/strict'
import { launch, painted, ready } from './browser.mjs'

const hz = Number(process.argv[2] ?? 60), errors = []
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true })
  await ready(page, '?manual&q=low&blank', errors)
  const shot = async name => {
    if (!process.env.OUT) return
    await page.evaluate(() => clod.step(0))
    await painted(page)
    await page.screenshot({ path: process.env.OUT + '/steal-' + name + '.png' })
  }
  await page.evaluate(hz => {
    const { game: g, input, step, THREE: T } = clod
    const { town } = g, { traffic, streets } = town.life
    const pad = { connected: true, id: 'Test pad', mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    navigator.getGamepads = () => [pad]
    const wait = (s = 1 / hz) => step(Math.round(hz * s), 1 / hz, false)
    const until = (test, s, what) => {
      for (let i = 0; i < s * hz && !test(); i++) wait()
      if (!test()) throw Error(what)
    }
    const tap = (key = 'KeyE') => { input.press(key); input.release(key); wait() }
    const both = () => { tap(); tap() }
    const need = (check, message) => { if (!check) throw Error(message) }
    const buttons = () => [...document.querySelectorAll('.thumb')].filter(b => b.checkVisibility()).map(b => b.textContent)
    const start = ({ index = 0, taxi = false, speed = 0, side = -1.86, device = 'keys', street = false, west = false, night = false } = {}) => {
      bot.clean()
      input.flush()
      input.use(device)
      if (night) g.setting({ time: 'night', weather: 'rain' })
      g.play('roam')
      wait(.1)
      if (!street) {
        streets.tick = Infinity
        for (const c of streets.people) c.actor.leave()
        town.movers.tram.remove()
      }
      // Put one ordinary traffic car in the selected lane. In the street
      // case the pedestrian has to wait for it to arrive, brake and stop.
      const rng = traffic.rng
      traffic.cast({ pick: () => west ? 'west' : 'east', range: (a, b) => a === 8 ? 20 : b, chance: () => false }, .1, false)
      const road = traffic.drivers.find(d => d.car.driving).car.road
      traffic.rng = rng
      for (const d of traffic.drivers) { d.car.leave(); d.due = 1e6 }
      traffic.most = 0
      const d = taxi ? traffic.drivers.find(d => d.car.thing.spec.axles?.meter) : traffic.drivers.at(index)
      const { car } = d, t = car.thing, a = t.spec.axles
      // Leave a clear passenger pavement after the drive. At 30 Hz
      // the longer run put the walker on the crate outside the hotel.
      const s = road.length / 2 + (street ? 25 : west ? -22 : taxi ? 17 : 22)
      car.enter(road, s - (street ? 12 : 0), speed)
      d.pace = speed
      wait(.04)
      const door = a.doors.find(door => door.side < 0), where = road.at(s)
      const at = (x, y, z) => new T.Vector3(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), where.yaw)
        .add(new T.Vector3(where.x, 0, where.z))
      g.stroll(street ? at(0, .35, 3.35) : at(side, .35, door.outer.z), Math.PI / 2 - where.yaw, false, () => {})
      const f = g.state.fling, drive = f.foot.drive
      const cabin = town.site.cabins.rigs.get(t), who = cabin.riders[0].who
      const drivers = () => streets.people.filter(c => c.actor.shown && c.actor.who === who)
      wait(.14)
      need(who && car.driving, 'no driver on this road')
      return { d, car, t, a, f, drive, at, door, cabin, who, drivers }
    }
    window.trip = { g, town, streets, traffic, need, pad, buttons, wait, until, tap, both, start }
  }, hz)
  await page.evaluate(() => {
    const { g, start, need, tap, until, both, wait } = trip
    const { a, door, drive, t, cabin, who } = start()
    need(g.moment.panel === 'Open door', 'cannot inspect a stopped occupied car')
    tap('KeyB')
    until(() => g.moment.panel === 'Close door', 2.2, 'could not open the occupied car')
    need(door.angle > 1 && !a.parked && cabin.riders[0].who === who && !drive.car, 'opening stole the car')
    both()
    wait(.24)
    need(door.angle > 1 && drive.transfer, 'open door snapped shut before transfer')
    until(() => drive.car === t, 6.5, 'failed to enter the open door')
    need(!door.angle && a.parked, 'driver left the door open')
  })

  await page.evaluate(() => {
    const { start, need, until, both, wait } = trip
    const { a, drive, t, drivers } = start()
    const rear = a.doors[3]
    rear.pose(1.36)
    wait(.13)
    both()
    until(() => drive.car === t, 6.5, 'open rear door blocked driver exchange')
    need(!rear.angle && !drive.passenger && a.parked && drivers().length === 1, 'bad handoff past rear door')
  })

  // Start on an open street with the tram approaching the same door.
  await page.evaluate(() => {
    const { g, town, traffic, wait, until, need, start } = trip, { input } = clod
    const x = trip.current = start({ street: true, speed: 7 })
    const { car, d, drive, door, t } = x
    need(!drive.entry && car.v > 6, 'offered a moving vehicle')
    until(() => d.pause > 0, 4, 'traffic did not brake for the player')
    need(traffic.stopped(d) && !drive.entry, 'offered the bonnet')
    input.press('KeyS'); wait(.48); input.release('KeyS')
    input.press('KeyA')
    until(() => drive.entry, 1.6, 'no offer at the door')
    wait(.15); input.release('KeyA'); wait(.16)
    need(drive.entry === 'Steal' && drive.nearby === t && !door.angle, 'wrong handle')
    need(g.moment.car === 'Steal' && town.movers.tram.state === 'home', 'missing street prompt or tram')
  })
  await page.keyboard.down('e')
  await page.evaluate(() => trip.wait(.18))
  assert.match(await page.locator('.car-handle').innerText(), /Steal/i)
  await page.evaluate(() => {
    const { g, town, wait, until, need, current: x } = trip
    const { drive, t, door, who, drivers, cabin, f } = x
    need(!drive.busy && t.body.isKinematic() && !door.angle, 'half a hold took the car')
    until(() => drive.transfer?.exchange?.time > .7, 3, 'driver did not step out')
    const { rider } = drive.transfer.exchange
    need(g.moment.kind === 'boarding' && !drive.car && door.angle > 1 && door.contact.isEnabled(), 'bad open door')
    need(rider?.who === who && rider.fig.shown && rider.fig.opacity > .8 && !cabin.riders[0].who && !drivers().length,
      'lost or duplicated the driver')
    need(t.body.isDynamic() && town.parked.includes(t) && !x.car.driving && !f.claim.touched.has(t.id), 'lost the car')
    const tram = { thing: town.movers.tram, wide: 1.2, long: 5.4 }
    const p = t.body.translation()
    need(town.life.traffic.fleet.clashes(tram, p.x, p.z, 0), 'released the lane during the exchange')
    until(() => drivers().length, 1.5, 'no motorist on the road')
    const [{ actor }] = drivers()
    need(actor.act === 'argue' && !rider.fig.shown && actor.at.distanceTo(g.walker.pos) > 1, 'missing protest or clearance')
    need(!town.movers.tram.before.x && town.movers.tram.body.translation().x < t.body.translation().x - 6, 'tram failed to yield')
    until(() => drive.car, 3, 'lost control during the exchange')
    need(drive.car === t && !door.angle && !door.contact.isEnabled() && f.blame.mine(t), 'failed to take the wheel')
    wait(.5)
    need(town.movers.tram.before.x > 0, 'tram stayed stopped')
  })
  await page.keyboard.up('e')

  await page.evaluate(() => {
    const { g, start, need, wait, traffic, town, tap, both, until } = trip, { THREE: T, input } = clod
    const { t, a, car, cabin, drive, f, drivers, who } = start({ taxi: true, night: true })
    const passengers = cabin.riders.slice(1)
    // Cab occupancy varies by seed. Put someone in front if needed.
    if (!passengers[0].who) {
      town.site.cabins.passenger(t, town.site.cabins.rigs.get(traffic.tram).riders[0].who)
      a.meter.show(0)
    }
    const riders = passengers.map(r => r.who), { body, appearance } = t
    need(riders[0] && riders[0] !== who && a.headlights, 'expected a passenger and headlights')
    const pane = cabin.windows.find(w => !w.pane.screen)
    const p = new T.Vector3(...pane.pane.at).applyQuaternion(body.rotation()).add(body.translation())
    town.site.cabins.strike(t, { at: p, speed: 6, v: new T.Vector3(1, 0, 0) })
    a.wear.strike(town.site.time, 10, .02, 1)
    const dent = a.wear.front.crease
    need(pane.broken === 1 && dent > 0, 'no damage to preserve')
    const tank = a.tank
    tank.litres = 6
    both()
    until(() => drive.car, 6, 'could not take taxi')
    need(a.tank === tank && tank.litres > 5.9 && tank.litres <= 6, 'taking the taxi reset its fuel')
    need(a.headlights && !town.districts.taxi.serves(t) && drivers().length === 1, 'reset lights, fare or driver')
    tap('KeyV'); wait(.48)
    need(g.rig.driverView.active && cabin.dashboard.instruments, 'no working cockpit in the captured car')
    tap('KeyV')
    tap('KeyH'); tap('KeyF')
    need(!a.headlights && !f.claim.touched.has(t.id), 'switch or bill on an occupied taxi')
    const from = body.translation()
    input.press('KeyW'); wait(1.35); input.release('KeyW')
    const here = body.translation()
    need(here.x > from.x + 4 && !car.driving && !a.headlights, 'traffic took the wheel back')
    const other = { thing: traffic.tram, wide: .1, long: .1 }
    const hit = at => traffic.fleet.clash(other, at.x, at.z, 0)?.thing === t
    need(!hit(from) && hit(here), 'traffic used the old road position')
    both()
    until(() => !drive.car && drive.entry, 6, 'could not get back out')
    need(drive.entry === 'Get in' && !a.occupied && g.walker.on, 'asked to steal it twice')
    const left = tank.litres
    need(left < 5.95 && left > 5, 'trip did not use the taxi’s fuel')
    both()
    until(() => drive.car, 5, 'could not get back in')
    need(a.tank === tank && tank.litres <= left && tank.litres > left - .1, 're-entry changed the fuel level')
    need(drive.car === t && t.body === body && t.appearance === appearance && pane.broken === 1 &&
      a.wear.front.crease === dent && passengers.every((r, i) => r.who === riders[i]), 'replaced the body, damage or passengers')
    need(town.parked.filter(v => v === t).length === 1, 'duplicate parked entry')
    both()
    until(() => !drive.car && drive.entry, 5, 'missed second exit')
    f.finish()
    const otherSide = new T.Vector3(1.7, 0, a.doors[1].outer.z).applyQuaternion(body.rotation()).add(body.translation()).setY(.35)
    g.stroll(otherSide, Math.PI, false, () => {})
    wait(.2)
    need(g.walker.grounded && g.walker.pos.distanceTo(otherSide) < 1, 'passenger door obstructed')
    const beside = g.state.fling.foot.drive
    need(cabin.riders[1].who === riders[0] && !beside.entry, 'offered a full passenger seat')
    town.site.cabins.passenger(t, null)
    wait(.14)
    need(beside.nearby === t && beside.nearSeat === 1 && beside.entry === 'Get in', 'empty passenger seat unavailable')
    bot.clean()
    g.play('roam')
    wait(.2)
    need(body.isKinematic() && !town.parked.includes(t) && !a.parked && !a.occupied && !drivers().length, 'leaked into the next town')
  })

  await page.evaluate(() => {
    const { g, start, need, wait, both, until } = trip, { THREE: T } = clod
    // The same corner drops whether the car changes hands or is knocked
    // off its route, even if the impact happens after it comes loose.
    for (const how of ['steal', 'strike first', 'loosen first']) {
      const { t, a, drive } = start()
      const hub = t.colliders.at(-2), y = hub.translationWrtParent().y
      if (how === 'loosen first') t.loosen()
      const at = new T.Vector3(.82, 0, -1.15).applyQuaternion(t.body.rotation()).add(t.body.translation())
      const by = g.physics.things.find(o => o.spec.nature === 'fixed')
      const contact = { at, normal: new T.Vector3(0, 0, 1), closing: 21, impulse: t.mass * 21 }
      t.spec.collision.hit(t, { speed: 21, by, contact, at, v: new T.Vector3(0, 0, -21) })
      wait(.25)
      need(a.wear.missing === 1 && !a.tyres[2].visible, 'did not break a wheel')
      if (how !== 'loosen first') need(t.body.isKinematic(), 'lost the road before handoff')
      if (how === 'steal') {
        both()
        until(() => drive.car, 6, 'could not enter on three wheels')
      } else {
        if (how === 'strike first') t.loosen()
        wait(1)
        need(!a.parked && t.body.isDynamic(), 'wreck was still following a route')
      }
      need(a.hubs[2].visible && hub.radius() < .17 && t.body.translation().y < .66, how + ' left an invisible tyre')
      bot.clean()
      g.play('roam')
      wait(.1)
      need(!a.wear.missing && a.tyres[2].visible && Math.abs(hub.radius() - a.radius) < .001 &&
        Math.abs(hub.translationWrtParent().y - y) < .001, 'missing or displaced tyre after reset')
    }
  })

  await page.evaluate(() => {
    const { g, town, traffic, start, need, wait, both, until } = trip, { THREE: T } = clod
    const { t, car, drive, f } = start(), { road, s } = car
    both()
    until(() => drive.car, 6, 'missed the parked car test')
    both()
    until(() => !drive.car && drive.entry, 5, 'could not leave it in the lane')
    f.finish()
    g.stroll(new T.Vector3(40, .3, -15), 0, false, () => {})
    wait(.2)
    const at = t.body.translation(), next = traffic.drivers[1]
    need(traffic.fleet.touching({ ...at, wide: .1, long: .1, yaw: 0 })?.thing === t, 'lost the parked footprint')
    need(!next.car.fits(road, s), 'traffic could start inside the empty car')
    next.car.enter(road, s - 11, 6)
    next.pace = 7
    next.patience = .6
    until(() => next.car.ahead === t && next.car.v < 1, 4, 'follower failed to brake')
    until(() => next.car.s > s + .5, 12, 'abandoned car blocked the lane')
    need(t.body.translation().x > at.x + 3, 'follower drove through the abandoned car')
    next.car.leave()
    // Just inside the lane's safety margin the tram can squeeze past.
    // Directly on the tracks it should make physical contact instead.
    t.body.setTranslation(new T.Vector3(-10, at.y, -10.16), true)
    t.body.setLinvel(new T.Vector3(), true)
    t.body.setAngvel(new T.Vector3(), true)
    town.movers.tram.appear(new T.Vector3(-24, 1.5, -8))
    until(() => town.movers.tram.body.translation().x > -1, 5, 'abandoned car blocked the tram')
    t.body.setTranslation(new T.Vector3(at.x, at.y, -8), true)
    until(() => t.body.translation().x > at.x + 1, 5, 'tram failed to shove the car')
  })

  await page.evaluate(() => {
    // Get back in while another driver or the tram is bearing down on
    // the empty car. The ignition stays off until Gary actually sits.
    const { town, traffic, start, need, wait, both, until, tap } = trip, { THREE: T } = clod
    for (const lane of ['road', 'rail']) {
      const { car, t, a, drive } = start(), { road, s } = car
      both()
      until(() => drive.car === t, 6, 'failed to take the car for re-entry')
      if (lane === 'rail') {
        t.body.setTranslation(new T.Vector3(-10, .68, -8), true)
        wait(.3)
      }
      both()
      until(() => !drive.car && drive.entry === 'Get in', 5, 'failed to leave the car on ' + lane)
      const p = t.body.translation(), next = traffic.drivers[1]
      const reserved = () => traffic.fleet.clash(next.car, p.x, p.z, 0)?.thing === t
      both()
      need(drive.transfer?.approaching && reserved() && !a.occupied, 'lane open during approach')
      tap()
      need(!drive.busy && !reserved() && !a.occupied, 'lane still held after cancellation')
      wait(.15)
      if (lane === 'road') {
        next.car.enter(road, s - 5.7, 2.4)
        next.pace = 7
        next.patience = .6
        next.waited = 1
      } else town.movers.tram.appear(new T.Vector3(-24, 1.5, -8))
      both()
      wait(1.25)
      need(drive.transfer && !a.occupied && reserved(), 'lost re-entry to ' + lane + ' traffic')
      need(lane === 'road' ? next.car.v === 0 : town.movers.tram.before.x === 0, 'traffic failed to yield on ' + lane)
      until(() => drive.car === t, 4, 'could not finish re-entry on ' + lane)
      const now = t.body.translation()
      need(a.occupied && !a.boarding && Math.hypot(now.x - p.x, now.z - p.z) < .05, 'pushed during re-entry on ' + lane)
    }
  })

  await page.evaluate(() => {
    const { g, town, traffic, start, need, wait, until, tap, both, pad } = trip
    const moving = start({ speed: 2 })
    need(!moving.drive.entry && moving.car.v > 0, 'offered a car rolling past the handle')
    const wrong = start({ side: 1.86 })
    need(!wrong.drive.entry, 'offered a passenger door')
    const backing = start()
    backing.d.back = .5
    wait(.1)
    need(!backing.drive.entry && !traffic.stopped(backing.d), 'allowed reverse')
    const cancel = start()
    cancel.d.pace = 6
    both()
    need(cancel.drive.transfer?.approaching, 'missed the last step')
    tap()
    need(!cancel.drive.busy && cancel.car.driving && !cancel.door.angle, 'could not back out')
    until(() => cancel.car.v > 2, 4, 'left a driver waiting for ever')
    need(cancel.t.body.isKinematic() && cancel.cabin.riders[0].who === cancel.who && !cancel.drivers().length, 'driver left after cancellation')

    const interrupted = start()
    both()
    until(() => interrupted.drive.transfer?.exchange?.time > 1.36, 4, 'no driver at the sill')
    const standing = traffic.leaving.p.clone()
    interrupted.t.body.setLinvel({ x: 7, y: 0, z: 0 }, true)
    wait(.1)
    need(!interrupted.drive.busy && g.walker.on && interrupted.drivers()[0]?.actor.at.distanceTo(standing) < .32,
      'moved the driver across the road after a collision')

    const crash = start({ device: 'pad', west: true, index: -1 })
    const b = pad.buttons[1]
    b.pressed = true; b.value = 1
    wait(.5)
    b.pressed = false; b.value = 0
    until(() => crash.drive.transfer?.exchange?.time > .6, 3, 'pad failed to open the van')
    crash.t.body.setLinvel({ x: -7, y: 0, z: 0 }, true)
    wait(.15)
    need(g.walker.on && !crash.drive.busy && !crash.drive.car && !crash.a.occupied && !crash.a.boarding && !crash.door.angle &&
      !crash.door.contact.isEnabled() && crash.drivers().length === 1 && !traffic.leaving.shown, 'ghost left after an impact')

    const blocked = start()
    const wall = (x, z) => town.site.add({ name: 'Wall', nature: 'fixed', cover: 'street', value: 0,
      at: blocked.at(x, 1, z).toArray(), shapes: [{ kind: 'box', half: [.16, 1, .06] }] })
    wall(-2.55, .08)
    wait(.08)
    both()
    wait(.1)
    need(!blocked.drive.busy && blocked.drive.blocked && blocked.car.driving && !blocked.door.angle, 'driver stepped into a wall')
    wall(-1.25, blocked.door.outer.z)
    wait(.1)
    need(!blocked.drive.entry, 'handle through a wall')
  })

  await page.setViewportSize({ width: 568, height: 320 })
  const reset = async options => page.evaluate(options => {
    trip.current = trip.start({ device: 'touch', index: -1, west: true, ...options })
    return trip.buttons()
  }, options)
  assert.ok(!(await reset({ speed: 2 })).includes('Steal'))
  const buttons = await reset({})
  assert.ok(buttons.includes('Steal') && !buttons.includes('Gas') && !buttons.includes('Get in'), buttons.join(', '))
  await painted(page)
  await shot('offer')
  const take = page.locator('.thumb.board')
  await take.tap({ timeout: 3500 })
  await page.evaluate(() => trip.wait(.1))
  assert.match(await page.locator('.car-handle').innerText(), /Steal/i)
  await shot('confirm')
  await take.tap({ timeout: 3500 })
  await page.evaluate(() => {
    const { g, wait, current, need, buttons, until } = trip
    wait(.6)
    need(g.moment.kind === 'boarding' && !buttons().some(b => ['Steal', 'Exit', 'Gas'].includes(b)), 'buttons during handoff')
    until(() => current.drive.car, 6, 'touch failed to take the van')
    wait(.2)
    need(current.drive.car === current.t && buttons().includes('Gas') && buttons().includes('Exit') && !buttons().includes('Steal'), 'van pedals')
  })
  await shot('van')
  assert.deepEqual(errors, [])
  console.log('PASS at ' + hz + ' Hz. Traffic stop, handoff, tram, taxi, damage, re-entry, empty lane, wrecks, cancellation, impact, blocked doors, pad and touch.')
} finally {
  await browser.close()
}
