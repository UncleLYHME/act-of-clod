// A real walk on, journey and walk off. Other starts isolate missed
// boardings, call boxes, braking, footfalls and the moving wooden decks.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 920, height: 540 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const { boat, route, boxes } = g.town.harbour.ferry
    const wait = (n = 1) => step(n, 1 / 60, false)
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(8)
    const w = g.walker, events = [], contacts = []
    const place = (x, z, yaw = 0, y = 1.15) => {
      g.stroll(new T.Vector3(x, y, z), yaw, false, () => {})
      wait(32)
      const f = g.state.fling.foot, hit = f.then.smack
      f.then.smack = target => { contacts.push(target.thing.name); hit(target) }
      events.length = contacts.length = 0
      return g.state.fling
    }
    const sound = g.sound.play.bind(g.sound)
    g.sound.play = (name, cue) => {
      if (['toll', 'foghorn', 'hoot', 'creak', 'step', 'tick', 'splash', 'wash', 'yelp'].includes(name) && cue?.at && w.pos.distanceTo(cue.at) < 5) events.push(name)
      sound(name, cue)
    }
    const tap = code => { input.press(code); input.release(code) }
    const walk = (code, n) => { input.press(code); wait(n); input.release(code); wait(18) }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ p: w.pos, route, events: events.slice(-12), contacts, grounded: w.grounded }))
    }
    // Turn to port and lean into the brass footrest at cruising speed.
    // The moving console mustn't drag us down the aisle.
    place(0, -154, 0, .12)
    walk('KeyW', 160)
    wait(90)
    const turn = a => { input.look(a / (.0022 * input.sensitivity), 0); wait(45) }
    turn(-Math.PI / 2)
    const { helm } = g.town.harbour.ferry, centre = w.pos.z - route.z
    need(g.moment.ride?.action === 'Horn' && !g.rig.reveal, 'hidden helm')
    input.press('KeyW')
    for (let i = 0; i < 28; i++) {
      wait()
      need(Math.abs(w.pos.z - route.z - centre) < .02 && w.pos.x > -.35 && w.floor === boat, 'sliding along the footrest')
    }
    input.release('KeyW')
    wait(15)
    for (let i = 0; i < 2; i++) {
      events.length = 0
      const before = helm.gauge.rotation.x
      tap('KeyQ')
      wait(8)
      need(!events.includes('hoot') && helm.cap.position.x === -.792, 'horn before contact')
      wait(6)
      need(helm.cap.position.x < -.824 && events.includes('tick') && events.includes('hoot') &&
        helm.gauge.rotation.x < before, 'could not sound horn')
      wait(25)
      need(helm.cap.position.x === -.792 && events.filter(n => n === 'hoot').length === 1, 'horn stuck')
    }
    turn(Math.PI)
    events.length = 0
    tap('KeyQ')
    wait(20)
    need(!events.includes('hoot') && !g.moment.ride?.action, 'horn from behind')
    g.town.reset()
    wait(9)
    place(0, -154, 0, .12)
    walk('KeyW', 152)
    wait(209)
    const takeoff = w.pos.z - route.z
    need(Math.abs(route.speed) > 4, 'not under way')
    tap('Space')
    wait(6)
    need(!w.grounded && Math.abs(w.pos.z - route.z - takeoff) < .09, 'left behind in a jump')
    wait(78)
    need(w.underfoot === boat && Math.abs(w.pos.z - route.z - takeoff) < .28, 'missed the deck')
    // Walk beyond the flat aisle onto the stern tread. Keep the
    // ferry's full speed through a jump followed by a dive.
    input.press('KeyS')
    for (let i = 0; i < 75 && w.pos.z < route.z + 2.244; i++) wait()
    input.release('KeyS')
    wait(9)
    const stern = w.pos.z - route.z, flow = boat.before.z
    need(w.underfoot === boat && stern > 2.31 && flow < -4.2, 'did not reach the stern')
    tap('Space')
    wait(10)
    need(!w.grounded && Math.abs(w.pos.z - route.z - stern) < .06, 'lost motion at the stern')
    let dive
    g.state.fling.foot.then.topple = v => { dive = v }
    const aim = w.yaw
    tap('KeyF')
    wait()
    need(dive && Math.abs(dive.z - 9.5 * Math.cos(aim) - flow) < .12, 'lost motion in a dive')
    g.town.reset()
    wait(9)
    // Start the last stride beside a seated passenger. A jog into
    // their knees counts at closing speed, without the ferry's speed.
    for (const direction of [-1, 1]) {
      const jog = place(0, -154, 0, .12)
      walk('KeyW', 152)
      wait(direction < 0 ? 268 : 212)
      const x = direction < 0 ? -.53 : .58, z = direction < 0 ? -.741 : .726
      w.start(new T.Vector3(x, boat.body.translation().y + .023, route.z + z), direction < 0 ? Math.PI : 0, false)
      w.floor = boat
      wait(2)
      w.vel.z = direction * 3.7
      let kneeSpeed = 0
      const bump = jog.foot.bump.bind(jog.foot)
      jog.foot.bump = (t, into) => {
        if (t === boat && !w.grounded) kneeSpeed = Math.max(kneeSpeed, into)
        return bump(t, into)
      }
      const key = direction < 0 ? 'KeyW' : 'KeyS'
      input.press(key)
      tap('Space')
      wait(direction < 0 ? 6 : 12)
      input.release(key)
      need(w.on && !jog.claim.hurt.size, 'spurious injury on the ferry')
      if (direction < 0) need(kneeSpeed > 2.5 && kneeSpeed < 4, 'knee impact speed ' + kneeSpeed)
      else need(w.pos.z - route.z > 1.2 && w.pos.y > 2.3 && w.underfoot === boat, 'knocked off the aft seat')
      g.town.reset()
      wait(9)
    }
    const rush = place(.633, route.z, -Math.PI / 2, 1.04)
    input.press('ShiftLeft')
    walk('KeyW', 31)
    input.release('ShiftLeft')
    need(w.pos.x < -.29 && rush.claim.hurt.size === 1 && !events.includes('hoot'), 'ran into helm without impact')
    g.town.reset()
    wait(9)
    for (const side of [-1, 1]) {
      place(0, route.z + side * 1.44, side * Math.PI / 2, 1.03)
      walk('KeyW', 12)
      need(side * w.pos.x > .25 && side * w.pos.x < .32 && w.floor === boat, 'walked through a passenger')
      tap('KeyQ')
      wait(25)
      need(events.includes('yelp') && !events.includes('hoot'), 'passenger did not react')
      g.town.reset()
      wait(9)
    }
    // Leave the trigger before the bell finishes, still aboard at the
    // other end of the deck. This isn't a completed crossing.
    place(0, -154, 0, .12)
    walk('KeyW', 197)
    need(events.includes('foghorn') && !route.moving && !route.departing && g.moment.ride &&
      !g.moment.ride.exit && g.town.harbour.ferry.hint(w.pos) === 'Step into the middle', 'false arrival at departure')
    g.town.reset()
    wait(9)
    const go = place(0, -154, 0, .12)
    // Walk across the slipway onto the boat without jumping or repositioning.
    walk('KeyW', 152)
    const start = w.pos.z - route.z
    need(Math.abs(start) < .64 && route.departing && events.includes('foghorn'), 'did not embark')
    let slip = 0, top = 0
    for (let i = 0; i < 245; i++) {
      wait(3)
      slip = Math.max(slip, Math.abs(w.pos.z - route.z - start))
      top = Math.max(top, Math.abs(route.speed))
      need(w.pos.y > 1.8 && w.pos.y < 1.97, 'left the boards')
      if (route.bank === -1) break
    }
    need(top > 5 && slip < .13 && route.bank === -1 && events.includes('toll'), 'missed landing')
    need(go.marks.has('ferry') && !go.claim.hurt.size && go.claim.total === 1250, 'wrong fare')
    need(g.moment.ride?.exit === 'W' && g.town.harbour.ferry.hint(w.pos).includes('ashore'), 'no word on how to leave')
    walk('Key' + g.moment.ride.exit, 71)
    need(!g.moment.ride && !g.town.harbour.ferry.unloading, 'exit prompt stayed up on land')
    need(w.pos.z < -201 && !route.moving, 'cannot leave')
    const empty = place(2.39, -158.36)
    const cap = boxes[0].thing.spec.object.children[1], rest = cap.position.z
    tap('KeyQ')
    wait(8)
    need(!contacts.length && cap.position.z === rest, 'early call')
    wait(4)
    need(contacts[0] === 'Ferry call button' && events.includes('tick') && cap.position.z < rest - .03, 'missed red button')
    // Calling while the previous passenger is still disembarking
    // must honour both the minimum layover and the queued call.
    wait(30)
    need(!route.moving && cap.position.z === rest, 'ignored layover')
    for (let i = 0; i < 92 && !route.moving; i++) wait(3)
    need(route.moving && cap.position.z === rest, 'did not send ferry')
    // Step from the quay onto the very end of the launch just as it
    // arrives. The caller hasn't yet crossed in this direction.
    wait(553)
    need(route.moving && route.z > -163.13, 'missed the approach')
    w.start(new T.Vector3(0, 1.02, -159.97), Math.PI, false)
    walk('KeyW', 9)
    wait(12)
    need(route.bank === 1 && !route.moving && !empty.marks.has('ferry'), 'paid for an empty crossing')
    need(w.floor === boat && g.moment.ride && !g.moment.ride.exit &&
      g.town.harbour.ferry.hint(w.pos) === 'Step into the middle', 'mistook the caller for a returning passenger')
    // Start a crossing, then walk into the channel ahead of it.
    place(-2.39, -202.64, Math.PI)
    tap('KeyQ')
    wait(47)
    need(contacts[0] === 'Ferry call button', 'button on other shore')
    place(0, -181, Math.PI, .06)
    wait(383)
    const clearance = Math.abs(w.pos.z - route.z) - 2.7
    need(route.stopped && clearance > .64 && clearance < 1.74 && route.speed === 0 && w.on, 'ran a wader down')
    walk('KeyA', 92)
    need(!route.stopped && w.on && route.speed < -.5, 'did not resume')
    // A car parked across the landing is clear of the channel. It
    // must not prevent the last metre of the approach or the next call.
    const parked = g.town.parked.find(t => t.spec.axles)
    parked.body.setTranslation(new T.Vector3(0, 1.745, -202.39), true)
    parked.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), true)
    wait(470)
    need(route.bank === -1 && !route.moving && !route.stopped && Math.abs(parked.body.translation().z + 202.39) < .13, 'braked for car on land')
    g.town.reset()
    wait(9)
    need(Math.abs(boat.body.translation().z + 162.79) < .01 && !route.moving && route.bank === 1, 'bad reset')
    place(-4.32, -168.066, 0, .1)
    const buoy = g.physics.things.find(t => t.name === 'Channel bell' && w.pos.distanceTo(t.home.p) < 2)
    const wind = new T.Quaternion().copy(buoy.body.rotation())
    tap('KeyQ')
    wait(11)
    need(contacts[0] === 'Channel bell' && !events.includes('toll'), 'bell sounded before rim contact')
    wait(7)
    const kicked = new T.Quaternion().copy(buoy.body.rotation()).angleTo(wind)
    wait(25)
    tap('KeyQ')
    wait(24)
    need(events.filter(n => n === 'toll').length === 2 && kicked > .2, 'silent or rigid buoy ' + kicked)
    place(7, -161.4, 0, .04)
    const waves = g.town.harbour.water.next
    walk('KeyW', 112)
    need(g.town.harbour.water.next - waves >= 3 && events.includes('step'), 'no wake')
    const travelled = -w.pos.z - 161.4
    need(travelled > 4.3 && travelled < 5.3, 'wading at street speed')
    // Step onto a moored boat and wait over an entire roll cycle.
    place(-11.196, -169)
    walk('KeyW', 36)
    const deck = w.pos.clone()
    wait(253)
    need(w.pos.y > 1.83 && w.pos.y < 2.4 && deck.distanceTo(w.pos) < .32 && w.grounded, 'lost footing on sloop')
    // A parked car must brake the ferry even with its driver on shore.
    place(-2.39, -202.64, Math.PI)
    parked.body.setTranslation(new T.Vector3(0, .698, -180.56), true)
    parked.body.setRotation(new T.Quaternion(), true)
    wait(14)
    tap('KeyQ')
    wait(377)
    const gap = route.z - 2.7 - parked.body.translation().z
    need(route.stopped && !route.speed && gap > 2.2 && Math.abs(parked.body.translation().z + 180.56) < .15, 'rammed car')
    parked.body.setTranslation(new T.Vector3(36, .682, -180), true)
    wait(68)
    need(!route.stopped && route.speed < -1, 'stuck after car cleared channel')
    g.state.fling.explode(new T.Vector3(2, 2, route.z), .35)
    wait(18)
    const end = route.z
    wait(96)
    need(boat.state === 'loose' && !route.moving && route.z === end && boat.before.length() < 20, 'phantom ferry')
    need(g.town.harbour.water.ferry.y === 0 && boxes.every(b => !b.thing.spec.object.children[2].visible), 'wake or lamps')
    events.length = 0
    tap('KeyQ')
    wait(70)
    need(events.includes('tick') && !events.includes('toll') && !route.departing &&
      g.town.harbour.ferry.hint(w.pos) === 'Ferry out of service', 'accepted a call after sinking')
    g.town.reset()
    wait(9)
    need(boat.state === 'home' && route.call(1) === 'board' && boxes[0].thing.spec.object.children[2].visible, 'no rescue')
    // Falling costs the free passage bonus. Put the recovery on the
    // deck (the same dive can also end in the water) before docking.
    for (const late of [false, true]) {
      const fall = place(0, -154, 0, .12)
      walk('KeyW', 152)
      wait(85)
      if (late) for (let i = 0; i < 275 && route.z > -196; i++) wait(2)
      need(route.moving && g.town.harbour.ferry.boarded, 'missed the crossing')
      tap('KeyF')
      wait(late ? 46 : 16)
      need(!w.on && !g.town.harbour.ferry.boarded, 'still eligible after diving')
      if (late) need(route.moving && route.z < -197.31, 'missed the last metre')
      fall.up(new T.Vector3(0, boat.body.translation().y, route.z), Math.PI, true)
      wait(late ? 126 : 587)
      need(w.on && w.floor === boat && !route.moving && route.bank === -1 && !fall.marks.has('ferry'), 'failed to recover on the boat')
      need(g.moment.ride?.exit && g.town.harbour.ferry.hint(w.pos).includes('ashore'), 'stranded a recovered passenger')
      g.town.reset()
      wait(9)
    }
    // Reposition the starter car just before the slipway. From there,
    // use its ordinary suspension, tyres and throttle through both ramps.
    g.toMenu()
    g.play('roam')
    wait(12)
    tap('KeyC')
    wait()
    bot.transfer(true)
    const drive = g.state.fling.foot.drive, car = drive.car
    need(car, 'starter car unavailable')
    car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI), true)
    car.body.setTranslation(new T.Vector3(34, .761, -153.4), true)
    wait(23)
    events.length = 0
    input.press('KeyW')
    let speed = 0
    for (let i = 0; i < 506 && w.pos.z > -201.5; i++) {
      wait()
      if (Math.abs(w.pos.z + 181) < 6) speed = Math.max(speed, w.vel.length())
    }
    input.release('KeyW')
    need(drive.car && w.pos.z < -201 && speed > 8 && speed < 10, 'lost the car or no water resistance')
    need(events.filter(k => k === 'splash').length === 1 && events.includes('wash'), 'tyre wash')
    return { slip, top, clearance, gap, kicked, travelled, speed }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
