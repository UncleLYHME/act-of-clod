// Real cars, people and traffic controls. The controlled junction uses
// the same lane entry as a naturally arriving driver.
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.setViewportSize({ width: 1040, height: 614 })
  console.log('morning traffic', await page.evaluate(() => {
    const { town, input, g, wait, need, stand } = bay
    const { traffic } = town.life, reg = traffic.regional, { lights } = reg
    const fresh = (time = 'day', weather = 'clear', quiet = false) => {
      bot.clean()
      input.flush()
      input.use('keys')
      town.life.wild = false
      g.setting({ mode: 'roam', time, weather })
      g.play('roam')
      if (quiet) {
        traffic.most = 0
        for (const d of traffic.drivers) d.car.leave()
        town.life.east.step = () => {}
        for (const n of town.life.east.people) n.actor.leave()
      }
      wait(.32)
    }
    const east = () => traffic.drivers.filter(d => d.east && d.car.driving)
    const j = [...lights.controls.keys()].find(p => p.x === 488 && p.z === -148)
    const approach = (p = j) => p.exits.find(e => e.dx === -1).to.exits.find(e => e.to === p)
    const spawn = (p, turn = false) => {
      const d = traffic.drivers.find(d => d.east)
      const rng = reg.rng
      reg.rng = { chance: () => !turn, int: (_a, b) => b }
      reg.start(d, approach(p), true)
      reg.rng = rng
      need(d.car.driving && reg.trips.has(d), 'no vehicle on approach')
      return d
    }
    Object.assign(bay, { fresh, traffic, reg, lights, east, j, spawn })
    fresh()
    need(!east().length, 'spawned the neighbourhood off camera')
    stand(j.x + 6.7, j.z + 10.1, -.58)
    wait(.7)
    need(east().length === 18 && lights.controls.size === 25, 'wrong day fleet ' + east().length)
    return [east().length, lights.controls.size, town.site.cabins.used]
  }))
  await shot('east-burnside')
  console.log('journeys', await page.evaluate(() => {
    const { wait, need, east, reg, traffic } = bay
    let speed = 0, samples = 0, stopped = 0, turns = 0
    const roads = new Set(), vehicles = new Set()
    for (let i = 0; i < 120; ++i) {
      wait(.25)
      const tangles = traffic.fleet.tangles()
      need(!tangles.length, 'overlap ' + JSON.stringify(tangles))
      for (const d of east()) {
        const { car } = d, trip = reg.trips.get(d)
        need(trip, 'unassigned driver')
        vehicles.add(car)
        roads.add(trip.into)
        if (!car.v && trip.stop - car.s < .4 && !trip.allowed) stopped++
        if (car.thing.spec.axles.signals.lit) turns++
        speed += car.v
        samples++
      }
    }
    const mean = speed / samples
    const report = { vehicles: vehicles.size, roads: roads.size, mean, turns, stopped }
    need(roads.size > 40 && turns > 10 && stopped > 5 && mean > 2.7, 'stalled ' + JSON.stringify(report))
    return report
  }))
  console.log('rain', await page.evaluate(() => {
    const { fresh, east, stand, wait, need } = bay
    fresh('night', 'rain')
    stand(642.1, 4.5, .58)
    wait(1.6)
    const cars = east()
    need(cars.length === 6 && cars.every(d => d.pace <= 8.401), 'night shift ' + cars.length)
    return cars.length
  }))
  await shot('east-rain')

  await page.evaluate(() => {
    const { fresh, stand, wait, need, until, j, reg, lights, spawn, traffic } = bay
    fresh('day', 'clear', true)
    stand(j.x - 13, j.z - 4.96, 2.07)
    const red = () => lights.color(j, true) === 0
    until(() => !red(), 15, 'red never released')
    until(red, 12, 'no red')
    const d = spawn(j, true)
    const trip = reg.trips.get(d)
    need(trip.out.dz, 'driver picked a straight lane')
    until(() => traffic.stopped(d) && d.car.s > 1, 6, 'no braking at red')
    need(red() && Math.abs(d.car.s - trip.stop) < .3, 'stopped across the line ' + [d.car.s, trip.stop])
    const s = d.car.s
    wait(1.4)
    need(traffic.stopped(d) && s === d.car.s, 'crept over red')
    Object.assign(bay, { d, trip, red })
  })
  await shot('east-red')
  console.log('signal', await page.evaluate(() => {
    const { d, trip, lights, j, red, wait, until, need, reg } = bay
    const s = d.car.s
    until(() => !red(), 15, 'signal stayed at red')
    need(d.car.s - s < .06, 'moved before green')
    until(() => reg.trips.get(d) !== trip, 13, 'missed turn')
    need(d.car.driving && reg.trips.get(d).into === trip.out, 'lost the through driver')
    const control = lights.controls.get(j)
    const pole = control.heads[0].thing
    pole.remove()
    wait(.09)
    need(control.dark && lights.color(j, true) == null && lights.color(j, false) == null, 'signal still floating')
    pole.reset()
    wait(.09)
    need(!control.dark && lights.color(j, false) != null, 'power not restored')
    return { stop: s, now: d.car.spot }
  }))

  console.log('debris and abandoned cars', await page.evaluate(() => {
    const { fresh, reg, lights, spawn, stand, park, town, traffic, wait, need, until, T } = bay
    const school = lights.schools[0], j = school.at
    const setup = () => {
      fresh('day', 'clear', true)
      stand(j.x - 10, j.z - 9)
      const d = spawn(j)
      d.patience = 1
      const trip = reg.trips.get(d)
      const front = town.parked.find(c => c.name === 'Family hatchback')
      return { d, trip, front }
    }
    const { d: wreck, trip: lane } = setup()
    const next = traffic.drivers.find(d => d.east && d !== wreck)
    wreck.car.thing.loosen()
    wait(.2)
    reg.start(next, lane.into, true)
    const safe = !next.car.driving

    const { d, front } = setup()
    const start = d.car.spot.x + 6.9
    park(front, start, d.car.spot.z, d.car.spot.yaw)
    // The driver sees the hatchback, but the obstacle hides the person
    // on the far side from the rays at both headlights.
    const person = town.life.east.people[0].actor
    person.cast(person.who, new T.Vector3(start + 2.66, .86, d.car.spot.z), 0, 'Bystander')
    wait(4)
    const shielded = Math.abs(front.body.translation().x - start) < .18 && person.up && d.car.v === 0
    person.leave()
    wait(6)
    const pushed = front.body.translation().x - start

    // A car hidden behind an abandoned hatchback waits through Walk.
    const behind = setup(), at = behind.d.car.spot
    const before = j.x - 6.45
    park(behind.front, before, at.z, at.yaw)
    school.call()
    wait(5.2)
    const drift = behind.front.body.translation().x - before
    const protectedWalk = school.walk && drift < .18

    // A more impatient follower must never be able to steal a turn
    // from the car at the line. Both should pass the displaced car.
    const first = setup()
    first.d.patience = 6.9
    const exit = first.d.car.road.at(first.trip.leave)
    park(first.front, exit.x, exit.z, exit.yaw)
    wait(4)
    reg.start(next, first.trip.into, true)
    next.patience = .25
    need(next.car.driving && reg.trips.has(next), 'missing follower')
    wait(3)
    const queue = [first.d.car.s, next.car.s, next.waited, reg.trips.get(next).allowed]
    need(first.d.car.v === 0 && next.car.v === 0 && next.waited > next.patience &&
      !reg.trips.get(next).allowed, 'follower reserved the junction ' + queue)
    until(() => next.car.spot.x > j.x + 4, 18, 'two cars wedged at the line ' + queue)

    const results = []
    for (const block of ['parked', 'wreck', 'wheel']) {
      const { d, trip, front } = setup()
      d.patience = 4.2
      const p = d.car.road.at(trip.leave)
      if (block === 'wheel') {
        const wheel = town.site.physics.things.find(t => t.name === 'Loose wheel' && t.state === 'gone')
        wheel.appear(new T.Vector3(p.x, .12, p.z))
        wheel.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2), true)
        wheel.body.setLinvel(new T.Vector3(), true)
        wheel.body.setAngvel(new T.Vector3(), true)
      } else {
        if (block === 'wreck') front.loosen()
        park(front, p.x, p.z, p.yaw)
      }
      wait(4)
      school.call()
      wait(3.2)
      const yielded = d.car.s <= trip.stop && !trip.allowed && school.walk
      until(() => school.light === 2, 10, 'crossing never released')
      wait(11)
      results.push([block, yielded, d.car.spot.x > j.x + 5])
    }
    const state = JSON.stringify({ safe, shielded, pushed, drift, protectedWalk, queue, results })
    need(safe, 'spawning through a wreck ' + state)
    need(shielded, 'pushed a car into a bystander ' + state)
    need(pushed > 2, 'no attempt to move a stalled car ' + state)
    need(protectedWalk, 'pushed a car through Walk ' + state)
    for (const [, yielded, recovered] of results) {
      need(yielded, 'driver reserved a blocked exit ' + state)
      need(recovered, 'driver never got past the obstruction ' + state)
    }
    return state
  }))

  console.log('blocked junction', await page.evaluate(() => {
    const { fresh, j, stand, lights, spawn, reg, town, park, wait, until, need, traffic } = bay
    fresh('day', 'clear', true)
    stand(j.x - 13, j.z - 5.6, 2.07)
    const phase = () => lights.color(j, true)
    until(() => phase() === 2, 18, 'no green')
    until(() => phase() === 0, 12, 'no red')
    const d = spawn(j), t = reg.trips.get(d)
    d.patience = 30 // Isolate the stale signal from the driver's nudge.
    until(() => traffic.stopped(d) && d.car.s > 1, 6, 'missed queue')
    const front = town.parked.find(c => c.name === 'Family hatchback')
    const p = d.car.spot
    park(front, p.x + 4.57, p.z, p.yaw)
    until(() => phase() === 2, 15, 'no release')
    until(() => t.allowed, 1, 'never saw the green')
    until(() => phase() === 0, 12, 'no return to red')
    const s = d.car.s
    need(reg.trips.get(d) === t && s <= t.stop, 'drove through the obstruction')
    park(front, j.x + 30, j.z + 8)
    wait(2)
    need(!t.allowed && d.car.s === s, 'entered on a stale green')
    until(() => reg.trips.get(d) !== t, 20, 'queue never moved')
    return [s, d.car.spot.x]
  }))

  await page.evaluate(() => {
    const { fresh, stand, town, g, need, tap, until, lights, spawn, traffic } = bay
    fresh('day', 'clear', true)
    const school = lights.schools.find(c => c.at.z === -48)
    const f = town.fixtures.all.find(b => b.machine?.tip === 'School crossing' && b.at.z > -48)
    const foot = stand(f.at.x, f.at.z + 1.06)
    need(foot.visit.focus === f && g.moment.operate === 'Press', 'no crossing button ' + JSON.stringify([f.at, g.moment.operate]))
    tap()
    // At 120 Hz the button can latch between two fixed traffic steps.
    until(() => school.waiting && school.light === 1, 2, 'request never reached amber')
    need(!school.walk, 'road should be clearing')
    const d = spawn(school.at)
    until(() => school.walk, 4, 'never got walk')
    need(school.light === 0 && traffic.stopped(d), 'moving into walk')
    Object.assign(bay, { school, d, f })
  })
  await page.evaluate(() => {
    const { school, stand } = bay
    stand(school.at.x, school.at.z + 4.37)
  })
  await shot('school-walk')
  console.log('crosswalk', await page.evaluate(() => {
    const { need, d, wait, input, g, until, traffic, lights, school } = bay
    const { x, z } = school.at
    input.press('KeyW')
    until(() => g.walker.pos.z < z + .12, 3, 'missed stripes')
    input.release('KeyW')
    wait(9)
    need(school.clearing && traffic.stopped(d) && school.includes(g.walker.pos), 'left a pedestrian on the road')
    input.press('KeyW')
    until(() => g.walker.pos.z < z - 4, 3, 'could not cross')
    input.release('KeyW')
    until(() => d.car.spot.x > x + 5, 5, 'stuck at school')
    need(school.light === 2 && !lights.permission(school.at) && school.waiting, 'no second request')
    return { walker: g.walker.pos.z, driver: d.car.spot.x }
  }))

  console.log('driver change', await page.evaluate(() => {
    const { fresh, stand, lights, j, reg, spawn, town, traffic, g, T, until, tap, wait, need } = bay
    fresh('day', 'clear', true)
    stand(j.x - 10, j.z - 6)
    until(() => lights.color(j, true) !== 0, 15, 'no green')
    until(() => lights.color(j, true) === 0, 12, 'missed red')
    const d = spawn(j), { car } = d, t = car.thing
    until(() => traffic.stopped(d) && car.s > 1, 5, 'missed parked car')
    const door = t.spec.axles.doors.find(k => k.side === -1)
    const p = new T.Vector3(-1.83, 0, door.outer.z).applyQuaternion(t.body.rotation()).add(t.body.translation())
    const { drive } = stand(p.x, p.z, Math.PI / 2 - car.spot.yaw)
    need(drive.nearby === t && drive.entry === 'Steal', 'no offer at stopped driver door ' + drive.entry)
    tap()
    bot.transfer(true)
    wait(.3)
    need(drive.car === t && !reg.trips.has(d) && town.parked.includes(t), 'lost the car when the driver changed')
    const at = t.body.translation()
    bay.move('KeyW', 1.9)
    const distance = Math.hypot(t.body.translation().x - at.x, t.body.translation().z - at.z)
    need(distance > 4 && drive.car === t, 'car still controlled by traffic')
    fresh()
    need(!town.parked.includes(t) && !t.spec.axles.parked, 'borrowed car did not reset')
    return [t.name, distance]
  }))
})
