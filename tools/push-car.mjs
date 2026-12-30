// node tools/push-car.mjs [60] — across the kerb and all the way to pump 2.
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.evaluate(() => {
    const { g, T, start, stand, wait, need, tap, input } = bay
    const road = (opt = {}, weather = 'clear') => {
      const { car, tank } = start({ z: -10, ...opt })
      if (weather !== 'clear') { g.setting({ time: 'day', weather }); wait(.4) }
      const foot = stand(55, -7.35)
      const tyres = () => car.colliders.slice(-4).map(c => c.friction())
      const locked = () => tyres().every(k => k > .45)
      const push = foot.pushCar
      return { car, tank, foot, push, locked }
    }
    const track = (trip, limit, seconds) => {
      const { car, push, tank, foot } = trip
      const pos = () => car.body.translation()
      let gap = 0, rise = 0
      input.press('KeyW')
      const wrist = hand => {
        const a = g.ragdoll.limbs['fore' + hand.side].body
        return new T.Vector3(0, -.17, 0).applyQuaternion(a.rotation()).add(a.translation()).distanceTo(hand.at)
      }
      for (let i = 0; i < seconds * bay.hz && pos().z > limit; i++) {
        wait()
        const h = push.reach
        need(h && h.other && push.busy, 'lost grip at ' + pos().z + ' ' + car.name)
        gap = Math.max(gap, wrist(h), wrist(h.other))
        rise = Math.max(rise, car.body.linvel().y)
      }
      need(pos().z <= limit && Math.abs(pos().x - 55) < .25, 'missed bay ' + JSON.stringify(pos()))
      need(gap < .121 && rise < 1.15, 'hands or wheels left the kerb ' + gap + ', ' + rise)
      need(tank.empty && !foot.drive.car && !car.spec.axles.occupied && !g.guide.recovery.offer, 'turned on the ignition or tow')
      return { gap, rise }
    }
    const roadTrip = road()
    Object.assign(bay, { road, track, roadTrip })
    const { push, locked } = roadTrip
    need(locked() && push.action === 'Push', 'no push at rear')
    tap()
    wait(.86)
    need(push.action === 'Let go' && !locked(), 'handbrake still on')
    track(roadTrip, -16, 7)
  })
  await shot('push-forecourt')
  await page.evaluate(() => {
    const { track, roadTrip, input, wait, tap, g, need } = bay
    const { car, foot, push, locked } = roadTrip
    track(roadTrip, -22.97, 5)
    input.press('Space')
    wait(.41)
    need(Math.abs(car.body.linvel().z) < .09 && g.walker.grounded && push.busy, 'brake jumped')
    input.release('Space')
    input.release('KeyW')
    tap()
    wait(.6)
    need(locked() && !push.busy && !foot.drive.busy && !foot.drive.intent.pending, 'bad release')
    // From here to the driver's seat there are no position changes from the test.
    bay.move('KeyD', .62)
    need(foot.fuel.action === 'Nozzle', 'could not walk to pump 2')
    tap()
    wait(1.6)
    bay.move('KeyA', .43)
    need(foot.fuel.action === 'Fill', 'no cap after pushing')
    tap()
    wait(1.6)
    need(foot.fuel.action === 'Stop' && roadTrip.tank.litres > 1, 'dry after filling')
  })
  await shot('push-filling')
  await page.evaluate(() => {
    const { tap, wait, need, roadTrip, town, g } = bay
    wait(5)
    const pump = town.station.pumps.find(p => p.number === 2)
    need(roadTrip.tank.full && pump.held, 'no shut-off')
    bay.move('KeyD', .37)
    need(roadTrip.foot.fuel.action === 'Return', 'could not walk back to pump 2')
    tap()
    wait(1.55)
    need(pump.ready && !roadTrip.foot.servicing, 'failed to stow')
    bay.move('KeyA', .26)
    tap()
    bot.transfer(true)
    need(roadTrip.foot.drive.car === roadTrip.car && roadTrip.tank.litres > 41, 'failed to reboard')
    const z = g.walker.pos.z
    bay.move('KeyW', .64)
    need(g.walker.pos.z < z - 1, 'failed to drive away')
  })
  await page.evaluate(() => {
    const { road, track, g, need, input, tap, wait, stand, pressB, pad } = bay
    const van = road({ model: "Plumber's van" })
    tap()
    wait(1)
    track(van, -16, 7)
    input.release('KeyW')
    wait(.8)
    input.press('KeyS')
    wait(.75)
    need(van.car.body.linvel().z > .68 && van.push.busy, 'could not pull the van backwards')
    input.release('KeyS')
    tap()
    wait(.65)
    need(van.locked(), 'rolling van after release')
    const ice = road({}, 'snow')
    tap()
    wait(1)
    track(ice, -16, 10)
    input.release('KeyW')
    g.play('roam')
    wait(.26)
    need(ice.locked() && !g.state.fling.foot.pushCar.busy, 'town restart left the brake off')
    const padTrip = road({ device: 'pad' })
    pressB()
    wait(.9)
    pad.axes[0] = .9
    pad.axes[1] = -1
    wait(1.46)
    const { car, push } = padTrip
    need(push.busy && car.body.translation().x > 55.25 && Math.abs(car.spec.axles.steer) > .12, 'steering failed')
    pad.axes[0] = pad.axes[1] = 0
    car.body.setLinvel({ x: 5, y: 0, z: 0 }, true)
    wait(.1)
    need(!push.busy && padTrip.locked(), 'a collision dragged the player')
    need(!road({ fuel: .1 }).push.action, 'push offered on fuelled car')
    need(!road({ model: 'Milk float' }).push.action, 'push offered on the milk float')
    const damaged = road()
    damaged.car.spec.axles.wear.missing = 1
    wait(.1)
    need(!damaged.push.action, 'car rolls without a wheel')
    const empty = road()
    const side = stand(56.7, -10, -Math.PI / 2)
    need(!side.pushCar.action && side.drive.entry === 'Get in', 'door replaced by push')
    const front = stand(55, -12.55, Math.PI)
    need(!front.pushCar.action && empty.tank.empty, 'pushing by the bonnet')
  })

  await page.setViewportSize({ width: 568, height: 320 })
  await page.evaluate(() => {
    const { road, buttons, need } = bay
    bay.phone = road({ device: 'touch' })
    need(buttons().includes('Push'), 'no push button')
  })
  const handle = page.locator('.thumb.board')
  await handle.tap({ timeout: 3500 })
  await page.evaluate(() => {
    const { wait, buttons, need } = bay
    wait(.9)
    need(buttons().includes('Let go') && buttons().includes('Brake') &&
      !buttons().some(x => /Gas|Hook|Smack|Jump|Dive|Horn|Exit|Tow|Pose/.test(x)), 'push buttons ' + buttons().join(', '))
    need(document.body.textContent.includes('Drag up to push'), 'mower tip')
  })
  await shot('push-phone')
  await handle.tap({ timeout: 3500 })
  await page.evaluate(() => {
    const { wait, need, phone } = bay
    wait(.6)
    need(!phone.push.busy && phone.locked(), 'touch release')
  })
})
console.log('PASS at ' + hz + ' Hz. Kerb to pump to driving, snow, van, steer, reverse, brake, impact, restart, pad and touch.')
