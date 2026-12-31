// Three shifts, both seats and all ways to interrupt a trip.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  const result = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const { town, walker } = g, taxi = town.districts.taxi
    const cabs = town.parked.filter(c => c.spec.axles?.meter)
    const car = cabs[0], { body, spec: { axles } } = car
    const { meter, wear, doors } = axles, passenger = doors.find(d => d.side > 0)
    const seat = town.site.cabins.rigs.get(car).riders[1]
    const ranks = [...taxi.riders.keys()], first = ranks[0]
    const actor = rank => taxi.riders.get(rank).actor
    const wait = (n = 1) => step(n, 1 / 30, false)
    const tap = key => { input.press(key); input.release(key); wait() }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' · ' + JSON.stringify({ progress: taxi.progress, stop: taxi.current?.name,
        fare: meter.fare, prompt: taxi.notice?.text, at: body.translation() }))
    }
    const fares = () => g.state.fling.claim.lines.filter(l => l.text.startsWith('Taxi fare'))
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (cue, o) => { sounds.push(cue); play(cue, o) }
    const shut = () => doors.every(d => !d.angle && !d.contact.isEnabled())
    const fresh = () => {
      bot.clean()
      g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
      g.play('roam')
      town.life.wild = false
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      wait(10)
      need(cabs.filter(c => c.home.p.x < 200).length === 2 && cabs.length === 4, 'two cabs on each bank')
      for (const cab of cabs) {
        const pin = taxi.destinationFor(null, cab.home.p)
        need(pin && pin.distanceTo(cab.home.p) < 2, 'wrong taxi at ' + cab.home.p.x)
      }
      need(!seat.who && !taxi.hired && taxi.progress === '0/4' && meter.fare === null && shut(), 'dirty restart')
      need(ranks.every(r => actor(r).up && actor(r).at.distanceTo(r.queue) < .02), 'missing passenger')
      const p = taxi.destinationFor(null, car.home.p).clone()
      const dir = new T.Vector3(1, 0, 0).applyQuaternion(body.rotation())
      g.stroll(p, Math.atan2(dir.x, -dir.z), false, () => {})
      wait(17)
      const drive = g.state.fling.foot.drive
      need(drive.nearby === car, 'no taxi at the handle')
      tap('KeyC')
      bot.transfer(true)
      wait(16)
      need(drive.car === car, 'no driver')
      return drive
    }
    const park = (rank, offset = 0, along = 0, turn = 0) => {
      body.setTranslation(rank.point(offset, along), true)
      body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), rank.yaw + turn), true)
      body.setLinvel(new T.Vector3(), true)
      body.setAngvel(new T.Vector3(), true)
      wait(35)
    }
    const wall = side => {
      const p = new T.Vector3(1.38 * side, .22, -.2).applyQuaternion(body.rotation()).add(body.translation())
      const t = town.site.add({ name: 'Parking wall', value: 0, nature: 'fixed', cover: 'street',
        at: p.toArray(), ry: walker.yaw, shapes: [{ kind: 'box', half: [.13, .81, 2.15] }] })
      wait(3)
      return () => { t.body.setEnabled(false); wait(3) }
    }
    const call = () => { tap('KeyF'); wait(24) }
    const ride = () => { park(first); call(); wait(128); need(seat.who && !taxi.busy, 'passenger did not get in') }
    const vacant = () => !taxi.hired && taxi.progress === '0/4' && !seat.who && !fares().length && meter.fare === null && shut()

    // Wrong direction, an obstruction in the swing and a knocked-down customer.
    const driver = fresh()
    park(first, 0, 0, Math.PI)
    call()
    need(vacant() && taxi.notice.text.includes('Turn round'), 'served wrong side')
    park(first)
    const clearRight = wall(1)
    call()
    need(vacant() && taxi.notice.text.includes('blocked'), 'opened through a wall')
    clearRight()
    const waiting = actor(first)
    waiting.thing.loosen()
    waiting.thing.body.setLinvel({ x: -14, y: 5, z: 0 }, true)
    wait(34)
    call()
    need(vacant() && !waiting.up, 'served a falling customer')
    wait(170)
    need(waiting.up && waiting.at.distanceTo(first.queue) < .1, 'rank never recovered')

    // Hold the gas while the passenger is getting in. Further honks cannot start another trip.
    const start = new T.Vector3().copy(body.translation())
    call()
    input.press('KeyW')
    wait(40)
    tap('KeyF')
    wait(12)
    input.release('KeyW')
    need(taxi.busy && start.distanceTo(body.translation()) < .06 && passenger.angle > .2, 'moved before the latch')
    wait(82)
    need(taxi.hired === car && taxi.current === ranks[1] && meter.fare === 60 && seat.who === waiting.who && shut(), 'missed seat handoff')
    tap('KeyC')
    bot.transfer(false)
    wait(16)
    need(!driver.car && seat.who === waiting.who && taxi.hired === car, 'lost the fare on foot')
    tap('KeyC')
    bot.transfer(true)
    need(driver.car === car && seat.who === waiting.who && meter.fare === 60, 'could not return to the same seat')
    const clearLeft = wall(-1)
    const latch = []
    tap('KeyC')
    tap('KeyC')
    for (let i = 0; i < 220; i++) {
      wait()
      if (passenger.angle > .35) latch.push(driver.transfer ? 'driver' : 'rider')
      need(!driver.transfer || !seat.who && !taxi.busy, 'driver slid through the passenger')
    }
    need(vacant() && !driver.car && walker.on && latch[0] === 'rider' && latch.at(-1) === 'driver', 'trapped by the driver door')
    clearLeft()

    // A collision while the door is open, then a lost wheel and a tow.
    fresh()
    park(first)
    call()
    wait(49)
    need(passenger.angle > .3 && taxi.busy, 'no open panel')
    body.setLinvel({ x: 3, y: 0, z: 0 }, true)
    wait(6)
    need(vacant(), 'impact left a door hanging')
    wait(192)
    ride()
    wear.strike(town.site.time, 23, .99, .72)
    wait(64)
    need(vacant() && g.guide.recovery.offer === car, 'wheel loss kept the booking')
    tap('KeyT')
    wait(268)
    need(!wear.damaged && vacant() && waiting.up, 'tow lost the rank or charged a fare')

    // On foot the passenger waits. Taking a different cab frees the first.
    fresh()
    ride()
    tap('KeyC')
    bot.transfer(false)
    const spare = cabs[1]
    const door = new T.Vector3(-1.68, .14, -.43).applyQuaternion(spare.body.rotation()).add(spare.body.translation())
    const normal = new T.Vector3(1, 0, 0).applyQuaternion(spare.body.rotation())
    g.stroll(door, Math.atan2(normal.x, -normal.z), false, () => {})
    wait(22)
    tap('KeyC')
    tap('KeyC')
    // At one physics step per frame the driver sits down one whole
    // frame before the town cancels the fare in the previous cab.
    for (let i = 0; i < 650 && !g.state.fling.foot.drive.car; ++i) step(1, 1 / 120, false)
    wait(15)
    need(g.state.fling.foot.drive.car === spare && vacant(), 'switching taxis held the other booking')
    need(g.guide.target?.symbol === 'taxi' && g.guide.driveUp && g.guide.trail?.metres > 0, 'switching cabs lost the pin')
    spare.spec.axles.wear.strike(town.site.time, 8, 0, .97)
    wait(132)
    need(document.querySelector('.tally').textContent.includes('Find repairs'), 'meter hid repair directions')

    fresh()
    park(first)
    call()
    wait(47)
    need(passenger.angle > .1, 'no open door before filing')
    g.state.fling.claim.feat('Already earned', 200)
    bot.endWalk()
    wait(16)
    need(g.state.kind === 'claim' && shut() && !taxi.hired && !seat.who, 'filed with the door open')
    fresh()

    // Ask for the next passenger on the first free frame, with the
    // departing passenger crossing the same path behind the door.
    const toGarden = ranks.find(r => taxi.destinations.get(r) === ranks[2])
    park(toGarden)
    call()
    wait(135)
    park(ranks[2], 1.16, -2.68, .255)
    call()
    for (let i = 0; i < 130 && taxi.busy; i++) wait()
    need(taxi.progress === '1/4' && !taxi.busy, 'first passenger stayed at the door')
    taxi.horn(car)
    need(taxi.hired === car && taxi.busy, 'sent a parked driver away while the passenger stepped clear')
    wait(150)
    need(seat.who === actor(ranks[2]).who, 'second passenger could not board')
    fresh()

    // Start at Garden Halt and visit each rank in the order people request. Check a rough ride, the horn/latch
    // timing, the same clothes all the way through and the exact payout.
    const trip = []
    const pickups = new Set()
    for (let j = 0; j < ranks.length; j++) {
      const origin = j ? taxi.current : ranks[2], i = ranks.indexOf(origin)
      need(origin && !pickups.has(origin), 'repeated pickup')
      pickups.add(origin)
      const to = taxi.destinations.get(origin)
      need(to && to !== origin && ranks.includes(to), 'bad dispatch')
      const a = actor(origin)
      park(origin, .61, -2.24, i % 2 ? -.23 : .182)
      sounds.length = 0
      tap('KeyF')
      let walk = false, held = false, swung = false
      for (let n = 0; n < 158; n++) {
        wait()
        walk ||= a.up && a.act === 'walk'
        held ||= passenger.pull > .7 && a.fig.shown
        swung ||= passenger.angle > 1 && a.fig.shown && passenger.contact.isEnabled()
      }
      need(walk && held && swung && shut() && seat.who === a.who && !a.fig.shown && seat.fig.shown, 'clipped into the seat')
      need(sounds.includes('horn') && sounds.includes('latch') && sounds.includes('carShut'), 'silent catch')
      need(taxi.current === to && meter.fare === 60, 'wrong destination')
      if (!j) {
        wear.strike(town.site.time, 8, .07, .83)
        wait(12)
        need(!taxi.trip.fare.tipped && !wear.missing, 'impact kept the tip')
      }
      park(to)
      const total = meter.fare + (j ? 75 : 0)
      sounds.length = 0
      tap('KeyF')
      let inside = false
      for (let n = 0; n < 142; n++) {
        wait()
        inside ||= passenger.release > .7 && !seat.who && a.fig.shown
      }
      need(inside && a.up && a.at.distanceTo(to.exit) < .1 && shut() && meter.fare === null && !seat.who, 'did not walk to the pavement')
      need(sounds.includes('coin') && sounds.includes('latch') && sounds.includes('carShut'), 'silent drop-off')
      const expected = (j >= 4 ? 'Round ' + (Math.floor(j / 4) + 1) + ' · ' : '') + (j % 4 + 1) + '/4'
      need(fares().length === j + 1 && fares()[j].amount === total && taxi.progress === expected, 'incorrect payment')
      need(g.state.fling.marks.has('shift') === (j >= 3), 'wrong first shift milestone')
      trip.push([origin.name, to.name, total])
    }
    call()
    need(!taxi.current && !taxi.hired && fares().length === 12 && g.state.fling.marks.has('shift'), 'duplicate fare or missing finish')
    return trip
  })
  assert.deepEqual(errors, [])
  console.table(result)
} finally { await browser.close() }
