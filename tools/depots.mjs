// All east-bank forecourts use the same controls as the hotel.
import { depots } from '../src/world/fuel/locations.ts'
import { forecourt } from './forecourt.mjs'

const hz = Number(process.argv[2] ?? 60)
await forecourt(hz, async (page, shot) => {
  const count = await page.evaluate(() => bay.town.stations.length)
  if (count !== depots.length + 1) throw Error('missing station')
  for (let depot = 1; depot < count; depot++) {
    await page.evaluate(depot => {
      const { need, start, town, tap, wait, move, stand, g } = bay
      const { station, p, f, tank } = bay.here = start({ depot, pump: depot === 3 ? 1 : 2, fuel: 36 })
      need(station.open && p.ready && f.action === 'Nozzle', 'missing nozzle ' + depot)
      const sign = town.site.boards.get(station.place.name)
      need(sign?.lines[0] === station.place.name.toUpperCase() && sign.at.x === station.place.x - (station.place.compact ? 4.7 : 6), 'wrong forecourt sign')
      need(town.site.boards.get('Petrol prices').lines[0] === 'PUMP & CIRCUMSTANCE', 'lost the hotel sign')
      need(town.sheltered(g.walker.pos), 'no canopy')
      tap()
      wait(1.16)
      need(p.held && f.action === 'Return', 'missed handle ' + depot)
      move('KeyS', .43)
      need(f.action === 'Fill', 'wrong cap ' + JSON.stringify([depot, g.walker.pos, f.action]))
      tap()
      wait(2.43)
      need(tank.full && Math.abs(p.sold - 6) < .001 && p.held, 'wrong amount ' + p.sold)
      need(town.stations.every(s => s.pumps.every(o => o === p || o.ready && !o.sold)), 'other forecourt affected')
      move('KeyW', .41)
      need(f.action === 'Return', 'wrong rack')
      tap()
      wait(1.1)
      need(p.ready && p.nozzle.position.equals(p.rack), 'nozzle in hand')
      stand(station.place.x + 6, station.place.z + 16, -.362)
    }, depot)
    await shot('station-' + depot)
  }
  await page.evaluate(() => {
    const { need, start, tap, wait, move, g, town } = bay
    const { station, p, f } = bay.here = start({ depot: 2, z: -119 })
    tap()
    wait(1.17)
    move('KeyS', .52)
    tap('KeyQ')
    wait(.5)
    move('KeyA', .76)
    tap('KeyQ')
    wait(.24)
    const { view, fuel } = station.trail
    need(f.tricks.canLight && fuel.patches.length > 6 && p.held && !town.station.trail.fuel.patches.length, 'no trail')
    need(view.paint.mesh.visible && view.paint.mesh.position.distanceTo(g.walker.pos) < 4, 'paint on wrong bank')
    need(fuel.patches.every(o => Math.abs(o.at.y - .027) < .001), 'floating fuel')
    const { tricks } = f, strike = Object.getPrototypeOf(tricks).strike
    tricks.strike = (hand, leash) => strike.call(tricks, hand, leash, .62)
    tap('KeyX')
    bay.until(() => fuel.burning, 3.5, 'failed to ignite')
    wait(.23)
    need(!town.station.trail.fuel.burning && town.stations[2].trail.fuel.burning, 'wrong trail lit')
  })
  await shot('east-flame')
  await page.evaluate(() => {
    const { town, start, input, need, tap, wait, until } = bay
    const { station, p } = start({ depot: 1, z: 168 })
    need(!town.stations[2].trail.fuel.patches.length, 'spill survived reset')
    tap()
    wait(1.3)
    input.press('KeyS')
    until(() => p.leak.active, 6, 'port hose did not tear')
    input.release('KeyS')
    wait(2.33)
    need(station.trail.fuel.patches.length && !town.station.trail.fuel.patches.length, 'torn hose on wrong bank')
    need(Math.abs(p.nozzle.position.y - .071) < .005, 'detached handle above ground')
  })
  await shot('east-hose')
  console.log(count - 1, 'East Bank fuel stops, separate sales and spills, flame and breakaway OK at', hz)
})
