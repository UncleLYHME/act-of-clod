// Walk to each handle and use ordinary inputs through the game loop.
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  await page.evaluate(() => {
    const { g, start, stand, wait, need, tap, until, town, input } = bay
    bay.approach = (index, model = 'Hot hatch', device = 'keys') => {
      const { car } = start({ model, z: -13, yaw: 0, fuel: 20, device })
      const a = car.spec.axles, door = a.doors[index]
      town.site.cabins.empty(car)
      const foot = stand(55 + door.side * 1.54, -13 + door.outer.z, -door.side * Math.PI / 2)
      input.use(device)
      wait(.12)
      return bay.current = { car, a, door, drive: foot.drive, foot, index }
    }
    bay.confirm = (index, open = false) => {
      const { car, door, drive, foot } = bay.current
      if (open) {
        tap('KeyB')
        until(() => door.angle > 1 && !foot.panels.busy, 2.4, 'opening ' + index)
        wait(.19)
      }
      need(drive.nearby === car && drive.nearSeat === index, 'offer at door ' + index + ' got ' + drive.nearSeat)
      tap()
      need(drive.intent.pending?.seat === index, 'confirmation at ' + index)
      tap()
      need(drive.transfer?.path.door === door, 'wrong door ' + index)
      until(() => drive.car === car && !drive.busy, 4.5, 'entry ' + index)
      wait(.85)
      bay.seated(index)
    }
    bay.seated = index => {
      const { car, a, drive } = bay.current, pilot = index === 0
      need(drive.seatIndex === index && drive.passenger === !pilot, 'wrong seat ' + index)
      need(a.occupied === pilot && (town.driven === car) === pilot, 'false driver ' + index)
      need(!!g.guide.gear === pilot && document.querySelector('.dials').hidden === !pilot, 'dials ' + index)
      need(!!g.doll.slot === g.doll.carrying && !g.walker.body.isEnabled() && !a.doors.some(d => d.angle), 'not settled ' + index)
      need(g.moment.kind === 'driving' && g.moment.horn === pilot && (g.moment.pedals === 'ready') === pilot, 'driver controls ' + index)
      const p = g.ragdoll.position(new bay.T.Vector3()).sub(car.body.translation()).applyQuaternion(new bay.T.Quaternion().copy(car.body.rotation()).invert())
      const [x, , z] = car.spec.cabin.seats[index].at
      need(Math.hypot(p.x - x, p.z - z) < .12, 'wrong cushion at ' + p.toArray())
    }
    bay.leave = () => {
      const { drive, a } = bay.current
      const index = drive.seatIndex
      tap(); tap()
      need(drive.transfer?.path.door.seat === index, 'wrong exit ' + index)
      until(() => !drive.car && !drive.busy && g.walker.body.isEnabled(), 4.5, 'still in car')
      need(!a.occupied && !a.doors.some(d => d.angle), 'door or driver left behind')
      wait(.32)
      need(drive.nearby === bay.current.car && drive.nearSeat === index, 'lost handle after leaving ' + index)
    }
    bay.moveSeat = (index, key = 'KeyB') => {
      const { drive } = bay.current
      tap(key)
      need(drive.changing?.to === index && g.moment.kind === 'boarding', 'no slide to ' + index)
      until(() => !drive.busy, 1.4, 'stalled slide')
      wait(.14)
      bay.seated(index)
    }
  })
  for (const [model, count] of [['Hot hatch', 4], ["Plumber's van", 2]]) for (let i = 0; i < count; i++) {
    await page.evaluate(([model, i]) => {
      const { wait, need, tap, input, g } = bay
      const { car, a, drive } = bay.approach(i, model)
      bay.confirm(i, i === 0 || i === 2)
      if (i > 0) {
        const at = new bay.T.Vector3().copy(car.body.translation())
        const fuel = a.tank.litres, light = a.headlights
        tap('KeyV'); tap('KeyF'); tap('KeyH')
        input.press('KeyW'); wait(.6); input.release('KeyW'); wait(.1)
        need(a.tank.litres === fuel && drive.engine === undefined && !drive.honk.down && a.headlights === light &&
          !g.rig.driverView.active && at.distanceTo(car.body.translation()) < .06, 'passenger driving')
      }
    }, [model, i])
    await shot('seat-' + count + '-' + i)
    await page.evaluate(() => bay.leave())
  }
  await page.evaluate(() => {
    const { tap, wait, need, until, pad, input, town } = bay
    const { drive, car, a } = bay.approach(0)
    bay.confirm(0)
    bay.moveSeat(1)
    bay.moveSeat(2)
    bay.moveSeat(3)
    bay.moveSeat(0)
    bay.moveSeat(3, 'Digit4')
    bay.moveSeat(0, 'Digit1')
    town.site.cabins.passenger(car, town.site.cabins.rigs.get(town.life.traffic.tram).riders[0].who)
    need(town.life.traffic.passenger(car), 'missing fixture rider')
    tap('Digit2'); wait(.14)
    need(!drive.busy && !drive.passenger, 'occupied seat')
    input.use('pad')
    pad.buttons[15].pressed = true; wait(.09); pad.buttons[15].pressed = false; wait()
    until(() => drive.seatIndex === 2, 1.5, 'pad did not skip passenger')
    bay.seated(2)
    need(town.life.traffic.passenger(car), 'rider removed')
    bay.moveSeat(0, 'Digit1')
    input.press('KeyW'); wait(.52)
    tap('KeyB'); tap('Digit2')
    need(drive.seatIndex === 0 && a.occupied && !drive.busy && a.tank.litres < 20, 'switched while moving')
    input.release('KeyW')
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.evaluate(() => {
    bay.approach(1, 'Hot hatch', 'touch')
    bay.wait(.14)
  })
  const board = page.locator('.thumb.board')
  await board.tap()
  await page.evaluate(() => bay.wait(.1))
  await shot('seat-confirm')
  await board.tap()
  await page.evaluate(() => {
    const { wait, until, current, buttons, need, input } = bay
    until(() => current.drive.car, 5, 'touch failed')
    wait(.25)
    input.use('touch')
    const visible = buttons()
    need(visible.includes('Seat') && visible.includes('Exit') &&
      !visible.some(b => ['Brake', 'Horn', 'Gas', 'Rear', 'View', 'Lights'].includes(b)), 'passenger buttons ' + visible)
  })
  await shot('seat-touch')
  await page.locator('.thumb.car-part').tap()
  await page.evaluate(() => {
    bay.until(() => bay.current.drive.seatIndex === 2, 1.8, 'touch seat')
    bay.seated(2)
  })
})
console.log('PASS at ' + hz + ' Hz. Every seat, same-door exits, occupied seats and all three control schemes.')
