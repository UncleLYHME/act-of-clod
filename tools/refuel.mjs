// node tools/refuel.mjs [60] — the rack, the hand, the hose and the same car.
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.evaluate(() => {
    const { need, start, town, wait, tap, T, g } = bay
    const { car, tank, p, f, foot } = bay.first = start()
    const other = town.parked.find(t => t !== car && t.spec.axles.tank)
    bay.first.other = other.spec.axles.tank
    need(town.station.open && town.station.pumps.length === 4 && f.action === 'Nozzle', 'no working pumps')
    need(p.ready && p.nozzle.position.equals(p.rack) && !p.sold && tank.empty, 'dispenser not at rest')
    tap()
    wait(.43)
    const hand = () => {
      const arm = g.ragdoll.limbs['fore' + f.reach.side].body
      return new T.Vector3(0, -.17, 0).applyQuaternion(arm.rotation()).add(arm.translation())
    }
    bay.first.hand = hand
    need(!foot.drive.intent.pending && f.busy && p.held && p.nozzle.position.distanceTo(hand()) < .055, 'missed handle')
  })
  await shot('refuel-pickup')
  await page.evaluate(() => {
    const { need, wait, tap, move, first: { p, f, tank, hand, car, foot }, T, g } = bay
    wait(.62)
    need(f.action === 'Return' && p.nozzle.position.distanceTo(p.rack) > .09 && tank.empty, 'fuel before reaching car')
    tap('KeyZ')
    need(f.busy && !foot.hook.active, 'two tools in one hand')
    move('KeyS', .45)
    need(f.action === 'Fill' && hand().distanceTo(p.nozzle.position) < .035, 'lost the nozzle while walking')
    tap()
    wait(1.6)
    const cap = new T.Vector3(-.893, .198, -1.23).applyQuaternion(car.body.rotation()).add(car.body.translation())
    const spout = new T.Vector3(0, .143, -.35).applyQuaternion(p.nozzle.quaternion).add(p.nozzle.position)
    need(spout.distanceTo(cap) < .025 && hand().distanceTo(p.nozzle.position) < .065, 'spout or wrist off target')
    need(f.action === 'Stop' && p.sold > 5 && p.sold < 11 && p.sold === tank.litres, 'wrong dispensing rate')
    need(document.querySelector('.tally').textContent.includes(p.reading), 'pump and HUD disagree')
    need(!foot.drive.car && !g.guide.recovery.offer && !car.spec.axles.occupied, 'entered or towed during fill')
  })
  await shot('refuel-fill')
  await page.evaluate(() => {
    const { g, need, wait, tap, first: { p, f, tank, car, foot, other } } = bay
    wait(5.2)
    need(tank.full && p.sold === tank.capacity && !p.ready && f.busy && p.held, 'shut-off lost the nozzle')
    need(!f.action && f.hint.includes('pump 2') && p.nozzle.position.distanceTo(p.rack) > 1, 'no walk back')
    for (const key of ['KeyE', 'Space', 'KeyF', 'KeyT']) tap(key)
    wait(.43)
    need(f.busy && !foot.drive.car && !foot.drive.intent.pending && p.held && tank.full, 'skipped the walk')
    need(p.reading === '42.0 L' && other.litres === other.initial, 'wrong meter or wrong car')
    bay.move('KeyW', .39)
    need(f.action === 'Return', 'no rack on return')
    tap()
    wait(.35)
    need(!p.ready && f.reach && p.nozzle.position.distanceTo(bay.first.hand()) < .065, 'lost grip returning')
  })
  await shot('refuel-return')
  await page.evaluate(() => {
    const { g, need, wait, tap, first: { p, f, tank, car, foot } } = bay
    wait(1)
    need(!f.busy && p.ready && p.sold === tank.capacity && p.nozzle.position.equals(p.rack) &&
      p.nozzle.quaternion.equals(p.frame), 'did not hang up')
    bay.move('KeyS', .27)
    tap()
    bot.transfer(true)
    // The filler is behind the driver's door. Getting in here puts us
    // in the back, with no engine running until we take the wheel.
    need(foot.drive.car === car && foot.drive.seatIndex === 3 && foot.drive.passenger && tank.full, 'missed rear door by the filler')
    tap('Digit1')
    bay.until(() => !foot.drive.busy && foot.drive.seatIndex === 0, 1.6, 'could not reach the wheel')
    need(foot.drive.car === car && tank.litres > tank.capacity - .1 && foot.drive.engine !== undefined, 'did not restart')
    wait(.72)
    need(!tank.full && document.querySelector('.dials [role=meter]').getAttribute('aria-valuenow') === '100',
      'starting the engine dropped the gauge immediately')
    need(!g.guide.pump && !document.querySelector('.tally').textContent.includes('Get out to refuel'),
      'told to get back out for more fuel')
    const z = car.body.translation().z
    bay.input.press('KeyW')
    wait(.62)
    bay.input.release('KeyW')
    need(car.body.translation().z < z - 1 && !tank.full && g.guide.vehicle === car, 'unable to drive away')
  })
  await shot('refuel-away')
  await page.evaluate(() => {
    const { need, start, wait, pressB, move, tap, town, input, until, g } = bay
    const take = (opt, use = tap) => {
      const stop = start(opt)
      need(stop.f.action === 'Nozzle', 'rack unavailable ' + opt?.pump)
      use()
      wait(1.2)
      need(stop.f.action === 'Return' && stop.p.held, 'cannot take nozzle ' + opt?.pump)
      return stop
    }
    const begin = (opt, use = tap) => {
      const stop = take(opt, use)
      move('KeyS', .42)
      need(stop.f.action === 'Fill', 'no Fill at ' + opt?.pump + ' ' + stop.f.hint)
      use()
      wait(1.27)
      need(stop.f.action === 'Stop' && stop.p.sold > 1, 'no delivery at ' + opt?.pump)
      return stop
    }
    bay.take = take
    bay.begin = begin
    const van = begin({ pump: 1, model: "Plumber's van", device: 'pad', fuel: 12 }, pressB)
    pressB()
    const partial = van.tank.litres
    wait(.8)
    need(partial > 12 && van.p.held && Math.abs(partial - 12 - van.p.sold) < 1e-6 && van.tank.litres === partial, 'partial stopped fill')
    move('KeyW', .35)
    need(van.f.action === 'Return', 'no pad return')
    pressB()
    wait(1.31)
    need(van.p.ready && !van.f.busy && van.tank.litres === partial, 'pad return')
    const interrupted = begin({ pump: 4 })
    move('KeyD', .32)
    const before = interrupted.tank.litres
    wait(.7)
    need(interrupted.tank.litres === before && interrupted.p.held && interrupted.f.busy, 'walking away kept filling or let go')
    const replaced = begin({ pump: 3 })
    replaced.car.appearance++
    wait(.09)
    need(replaced.f.busy && replaced.f.hint.includes('interrupted') && replaced.f.action !== 'Stop', 'hose followed a recycled chassis')
    const lost = begin({ pump: 2 })
    lost.car.body.setLinvel({ x: 0, y: 0, z: 2.7 }, true)
    wait(.15)
    const left = lost.tank.litres
    wait(.6)
    need(lost.f.busy && lost.p.held && lost.tank.litres === left && lost.f.action !== 'Stop', 'moving car still connected')
    const full = take({ fuel: 42 })
    move('KeyS', .45)
    need(!full.f.action && full.f.hint.includes('Tank full'), 'offered to overfill or return remotely')
    tap()
    wait(.8)
    need(full.p.held && full.p.sold === 0, 'full car consumed fuel or hung up')
    const restarted = take({ fuel: 41.99 })
    move('KeyS', .45)
    need(!restarted.f.action && restarted.f.hint.includes('Tank full'), 'offered a zero-litre top-up')
    tap()
    const milk = take({ model: 'Milk float' })
    move('KeyS', .42)
    need(!milk.tank && milk.f.action !== 'Fill', 'charged electric float with petrol')
    tap()
    const wrong = take({ yaw: 0 })
    move('KeyS', .45)
    need(wrong.f.action !== 'Fill' && wrong.tank.empty, 'filled through the body')
    tap()
    const hose = take({ z: -30 })
    input.press('KeyS')
    until(() => hose.f.hint.includes('taut'), 3.2, 'unlimited hose')
    wait(.9)
    input.release('KeyS')
    need(hose.f.busy && hose.p.held && hose.tank.empty && hose.p.outlet.distanceTo(hose.p.nozzle.position) < 5.6, 'pulled loose')
    need(g.walker.pos.distanceTo(town.station.pumps.find(p => p.number === 1).rack) < 1.36, 'not at wrong rack')
    tap()
    wait(.55)
    need(hose.f.busy && !hose.f.action, 'returned to a different rack')
    input.press('KeyW')
    until(() => hose.f.action === 'Return', 2.7, 'stuck at hose limit')
    input.release('KeyW')
    tap()
    wait(1.7)
    need(hose.p.ready && !hose.f.busy, 'hose did not come home')
    const broken = begin({})
    const sold = broken.tank.litres
    g.state.fling.first(broken.p.thing, 9)
    wait(.13)
    need(!broken.p.intact && !broken.f.busy && !broken.p.nozzle.visible && broken.tank.litres === sold, 'broken pump still filling')
    need(town.station.open && town.station.pumps.filter(p => p.ready).length === 3, 'broke all pumps')
    const reset = take({})
    g.play('roam')
    wait(.27)
    need(!reset.p.held && !reset.p.sold && reset.p.ready && reset.tank.litres === reset.tank.initial, 'reset leaked a hose or sale')
    // The door leaves the camera looking diagonally through the next
    // pump. Check the actual handoff from both ends of each island.
    for (const pump of [1, 2, 3, 4]) {
      const { p, f } = start({ pump, model: pump > 2 ? "Plumber's van" : 'Family hatchback' })
      const { rig } = g, { camera } = clod
      const heading = p.side * (pump <= 2 ? 2.33 : .81)
      rig.yaw = heading
      rig.pitch = -.166
      wait(.55)
      const visible = phase => {
        camera.updateMatrixWorld()
        const v = p.nozzle.position.clone().project(camera)
        need(rig.reveal > .9 && Math.abs(v.z) < 1 && Math.max(Math.abs(v.x), Math.abs(v.y)) < .86,
          'nozzle out of shot at pump ' + pump + ' during ' + phase)
        need(Math.abs(rig.heading - heading) < .01, 'camera changed walking direction')
      }
      tap()
      wait(.68)
      visible('pickup')
      wait(.55)
      input.stick.x = p.side * Math.cos(heading)
      input.stick.y = p.side * Math.sin(heading)
      wait(.42)
      input.stick.x = input.stick.y = 0
      wait(.23)
      need(f.action === 'Fill', 'missed cap at pump ' + pump)
      tap()
      wait(1.27)
      need(f.action === 'Stop' && p.sold > 0, 'no delivery at pump ' + pump)
      visible('fill')
      tap()
    }
    // Let go of the side view while carrying. Looking around after the
    // reach must not leave forward movement aimed away from the car.
    for (const mode of ['look after', 'automatic', 'manual', 'calm', 'straight']) {
      const { f } = start(), { rig } = g
      const calm = rig.calm
      rig.calm = mode === 'calm'
      rig.yaw = mode === 'straight' ? 0 : Math.PI / 2
      wait(.38)
      if (mode === 'manual') input.look(40, 0)
      tap()
      wait(.63)
      const angle = () => {
        const ray = clod.camera.getWorldDirection(new clod.THREE.Vector3())
        return Math.abs(Math.atan2(ray.x, -ray.z) - rig.heading)
      }
      if (mode === 'look after' || mode === 'automatic') {
        need(angle() > .7, 'no pan during pickup')
        wait(.25)
        if (mode === 'look after') input.look(40, 0)
      } else need(angle() < .06, 'pump overrode ' + mode + ' view')
      wait(1.45)
      need(f.action === 'Return' && angle() < .06, 'walking off camera direction in ' + mode)
      tap()
      rig.calm = calm
    }
    const blocked = start()
    town.site.add({ name: 'Panel', nature: 'fixed', cover: 'street', value: 0, at: [57.81, 1.2, -21.9],
      shapes: [{ kind: 'box', half: [.025, 1, .45] }] })
    wait(.14)
    need(!blocked.f.action, 'reached through obstruction')
  })

  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    const { need, buttons, start } = bay
    bay.phone = start({ pump: 1, device: 'touch' })
    need(buttons().includes('Nozzle') && !buttons().includes('Gas'), 'phone nozzle')
  })
  const use = page.locator('.thumb.board')
  await use.tap({ timeout: 3500 })
  await page.evaluate(() => {
    const { wait, move, buttons, need } = bay
    wait(1.3)
    move('KeyS', .42)
    need(buttons().includes('Fill') && !buttons().some(x => /Gas|Hook|Smack|Jump|Dive|Pose|Horn|Exit/.test(x)), buttons().join(', '))
  })
  await use.tap({ timeout: 3500 })
  await page.evaluate(() => {
    const { wait, buttons, need } = bay
    wait(1.7)
    need(buttons().includes('Stop') && !buttons().includes('Get in'), 'touch fill')
  })
  await shot('refuel-phone')
  await use.tap({ timeout: 3500 })
  await page.evaluate(() => {
    const { wait, need, phone: { f, p, tank } } = bay
    wait(.92)
    need(f.busy && p.held && !tank.empty && !tank.full && !bay.buttons().includes('Get in'), 'touch interrupted fill')
    bay.move('KeyW', .39)
    need(bay.buttons().includes('Return'), 'missing touch return')
  })
  await use.tap({ timeout: 3500 })
  await page.evaluate(() => {
    const { wait, need, phone: { f, p } } = bay
    wait(1.45)
    need(!f.busy && p.ready, 'touch return')
  })
})
console.log('PASS at ' + hz + ' Hz. Four pumps, view, wrist, cap, meter, re-entry, partial stop, hose, damage, reset, controls.')
