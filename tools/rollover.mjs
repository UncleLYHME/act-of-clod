// A rollover changes the camera, not who is in the driver's seat.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 896, height: 504 })
try {
  const report = await page.evaluate(() => {
    const { game: g, input, THREE: T, step, camera } = clod
    const { town, walker, guide, doll } = g
    const v = (...a) => new T.Vector3(...a)
    const pitch = angle => new T.Quaternion().setFromAxisAngle(v(0, 0, 1), angle)
    let hz = 60, drive, car, body, axles
    const tick = (n = 1) => step(n, 1 / hz, false), wait = s => tick(Math.round(s * hz))
    const tap = code => { input.press(code); input.release(code); tick() }
    const useDoor = () => { tap('KeyE'); tap('KeyE') }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, car: car?.name, p: body?.translation(), q: body?.rotation() }))
    }
    function seat(van, rate) {
      hz = rate
      bot.clean()
      g.setting({ mode: 'roam', weather: 'clear', time: 'day' })
      g.play('roam')
      town.life.traffic.most = 0
      for (const d of town.life.traffic.drivers) d.car.leave()
      if (van) {
        const { home } = town.parked.find(t => t.spec.axles.truck)
        const dir = v(1, 0, 0).applyQuaternion(home.q)
        g.stroll(v(-1.68, 0, .72).applyQuaternion(home.q).add(home.p), Math.atan2(dir.x, -dir.z), false, () => {})
      }
      wait(.3)
      useDoor()
      bot.transfer(true)
      drive = g.state.fling.foot.drive
      car = drive.car
      body = car.body
      axles = car.spec.axles
      need(axles.truck === van, 'wrong vehicle')
      tap('KeyV')
      need(g.rig.driverView.active, 'could not see dashboard')
    }
    const flip = (angle, height = 1.42, spin = 0) => {
      body.setTranslation(v(79, height, -113), true)
      body.setRotation(pitch(angle), true)
      body.setLinvel(v(), true)
      body.setAngvel(v(0, 0, spin), true)
    }
    let count = 0, frames = 0, peak = 0, top = -1, low = Infinity
    const seated = () => {
      need(drive.car === car && !drive.transfer && axles.occupied && !walker.body.isEnabled(), 'left car without asking')
      const hip = v(...car.spec.cabin.seats[0].at)
      hip.y -= .15
      hip.applyQuaternion(axles.chassis.quaternion).applyQuaternion(body.rotation()).add(body.translation())
      need(hip.distanceTo(g.ragdoll.limbs.pelvis.body.translation()) < .003, 'driver slipped off seat')
    }
    function climb(expected) {
      need(drive.transfer?.leaving && drive.transfer.path.door.side === expected, 'tried to exit into the road or a wall')
      const at = drive.transfer.at.clone()
      const last = v().copy(g.ragdoll.limbs.pelvis.body.translation())
      let inner = 0, open = 0
      for (let i = 0; i < 3 * hz && drive.car; i++) {
        need(!walker.body.isEnabled() && drive.transfer, 'interrupted climb')
        const { path } = drive.transfer, { door, reach } = path
        if (reach.weight === 1 && reach.curl === 1 && drive.transfer.progress > .71) {
          const palm = doll.hands[reach.side].getWorldPosition(v())
          need(palm.distanceTo(door.lever.getWorldPosition(v())) < .003, 'missed the inside release')
          inner++
        }
        if (door.angle > .74) open++
        tick()
        const hip = g.ragdoll.limbs.pelvis.body.translation()
        peak = Math.max(peak, last.distanceTo(hip) * hz)
        last.copy(hip)
        const head = doll.head.shape.getWorldPosition(v())
        low = Math.min(low, head.y - .21 * doll.root.scale.x)
        head.y += .25 * doll.root.scale.x
        top = Math.max(top, head.project(camera).y)
        frames++
      }
      need(inner > .1 * hz && open > .42 * hz, 'skipped door swing')
      need(!drive.car && walker.body.isEnabled() && walker.grounded && walker.pos.distanceTo(at) < 1, 'wrong landing')
      need(axles.doors.every(d => !d.angle && !d.contact.isEnabled() && !d.step?.visible), 'open door left behind')
      need(guide.recovery.offer === car, 'cannot tow on foot')
      count++
    }
    for (const van of [false, true]) for (const [angle, rate] of [[Math.PI / 2, 30], [-Math.PI / 2, 120], [Math.PI, 60]]) {
      seat(van, rate)
      flip(angle)
      input.press('KeyW')
      for (let i = 0; i < hz * 2; ++i) {
        tick()
        seated()
        need(!drive.grounded && !g.rig.driverView.active && v(0, 1, 0).applyQuaternion(camera.quaternion).y > 0, 'driving on roof')
      }
      input.release('KeyW')
      need(guide.recovery.offer === car && Math.abs(body.translation().z + 113) < .3, 'drove away while inverted')
      need(document.body.innerText.includes('Overturned') && document.body.innerText.includes('Get out'), 'missing exit hint')
      useDoor()
      climb(angle === Math.PI / 2 ? 1 : -1)
    }
    // The car can be nearly stationary at the top of a bounce. Even
    // with an exit queued, wait for it to actually reach the ground.
    seat(false, 60)
    wait(.6)
    flip(Math.PI, 1.65)
    useDoor()
    seated()
    need(!guide.recovery.offer, 'called a tow at the top of a bounce')
    for (let i = 0; !drive.transfer && i < 240; ++i) tick()
    need(drive.transfer?.leaving, 'failed to exit after bouncing')
    const landing = drive.transfer.at.clone()
    for (let i = 0; drive.transfer?.progress > .153 && i < 150; ++i) tick()
    need(drive.transfer && !walker.body.isEnabled(), 'did not reach the pavement')
    body.setLinvel(v(0, 0, 5), true)
    tick(3)
    need(!drive.car && walker.body.isEnabled() && walker.pos.distanceTo(landing) < 1, 'pulled back inside after landing')
    seat(false, 60)
    flip(Math.PI * .56, 3.8, 4)
    useDoor()
    wait(.31)
    seated()
    need(!guide.recovery.offer, 'called a tow in the air')
    for (let i = 0; !drive.transfer && i < 240; i++) tick()
    need(drive.transfer?.leaving, 'forgot the exit request')
    wait(.43)
    body.setLinvel(v(0, 0, 4), true)
    tick(3)
    seated()
    need(!drive.busy && axles.doors.every(d => !d.angle && !d.contact.isEnabled()), 'second impact left a loose door')
    // Both rear exits are unusable when we land on the left door
    // and another passenger is in the way on the high side.
    seat(false, 60)
    const cabins = town.site.cabins
    cabins.empty(car)
    tap('Digit4')
    wait(1.2)
    need(drive.seatIndex === 3, 'could not reach rear left')
    const riders = cabins.rigs.get(car).riders
    riders[2].who = cabins.rigs.get(town.life.traffic.tram).riders[0].who
    need(!!riders[2].who, 'missing passenger fixture')
    flip(Math.PI / 2, 1.03)
    wait(2)
    useDoor()
    need(drive.blocked && drive.passenger && guide.recovery.offer === car, 'passenger trapped without tow')
    wait(1.8)
    need(document.body.innerText.includes('Climb out or call a tow'), 'passenger label hid recovery')
    tap('KeyT')
    need(guide.recovery.active, 'passenger tow refused')
    wait(4)
    seated()
    need(!drive.passenger && riders[2].who, 'lost the rider on recovery')
    // On its roof the driver's door is on the right of this shot.
    const barrier = x => town.site.add({ name: 'Wall', nature: 'fixed', cover: 'street',
      at: [x, 1.5, -113], value: 0, shapes: [{ kind: 'box', half: [.15, 1.5, 2.6] }] })
    seat(false, 60)
    flip(Math.PI)
    wait(2)
    barrier(80.6)
    tick(4)
    useDoor()
    climb(1)
    seat(false, 60)
    flip(Math.PI)
    wait(2)
    barrier(77.4)
    tick(4)
    useDoor()
    seated()
    need(drive.blocked && guide.recovery.offer === car && document.body.innerText.includes('No room to get out'), 'blocked both doors without help')
    tap('KeyT')
    need(guide.recovery.active, 'failed to tow from the seat')
    wait(4)
    seated()
    need(!guide.recovery.active && v(0, 1, 0).applyQuaternion(body.rotation()).y > .98, 'returned overturned')
    need(peak < 9 && top < 1 && low > -.04, 'pose jumped or head left the shot ' + [peak, top, low])
    return { count, frames, peak, top, low }
  })
  assert.deepEqual(errors, [])
  console.log('PASS rollover', report)
} finally { await browser.close() }
