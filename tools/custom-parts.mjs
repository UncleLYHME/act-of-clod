// Exercise the car-specific meshes outside the shop UI. Shared paint and
// motors, repair, changing loads, wheel loss and the moving lid matter here.
import { forecourt } from './forecourt.mjs'

await forecourt(60, async page => {
  const report = await page.evaluate(() => {
    const { g, town, start, need, T } = bay
    const { car } = start({ model: 'Hot hatch', fuel: 20, z: -13, yaw: 0 })
    const all = [...town.parked, ...town.life.traffic.drivers.map(d => d.car.thing)]
    const ids = new Set()
    for (const t of all) {
      const v = g.customs.get(t)
      need(v && !ids.has(v.id), 'missing or duplicate plate for ' + t.name + ' ' + v?.id)
      ids.add(v.id)
      const a = t.spec.axles, stock = a.chassis.geometry
      const motor = t.spec.motor, wheel = a.tyres[0].geometry
      const door = a.doors.map(d => d.panel.geometry), lids = a.covers.map(c => c.leaf.geometry)
      const bill = v.quote()
      bill.choose('paint', 'lagoon')
      bill.choose('rims', 'spokes')
      bill.choose('engine', 'sport')
      bill.choose('wing', 'foil')
      v.show(bill.fit)
      need(a.tyres.every(w => w.geometry !== wheel) && t.spec.motor === motor, 'preview changed power or missed a rim')
      need(stock !== a.chassis.geometry, t.name + ' kept its factory paint')
      need(a.doors.every((d, i) => d.panel.geometry !== door[i]), t.name + ' missed a door')
      need(a.covers.every((c, i) => c.leaf.geometry !== lids[i]), t.name + ' missed a cover')
      need(!!a.spoiler?.visible === (!a.truck && !a.rack), 'wrong spoiler option')
      need(!!bill.fit.engine === !motor.electric, 'wrong motor option')
      v.show({})
      need(a.chassis.geometry === stock && !a.spoiler?.visible &&
        a.tyres.every(w => w.geometry === wheel) && a.doors.every((d, i) => d.panel.geometry === door[i]) &&
        a.covers.every((c, i) => c.leaf.geometry === lids[i]), 'factory refit')
    }
    const a = car.spec.axles, v = g.customs.get(car)
    const twin = all.find(t => t !== car && t.spec.motor === car.spec.motor)
    const stock = car.spec.motor, paint = a.chassis.geometry, rim = a.tyres[0].geometry
    need(twin && twin.spec.axles.chassis.geometry === paint, 'no comparison car')
    v.install({ paint: 'plum', rims: 'spokes', wing: 'foil', engine: 'race' })
    need(a.chassis.geometry !== paint && a.tyres[0].geometry !== rim && !a.factoryWing.visible &&
      car.spec.motor.top > stock.top && twin.spec.axles.chassis.geometry === paint &&
      twin.spec.axles.tyres[0].geometry === rim && twin.spec.motor === stock, 'model-wide purchase')
    const boot = a.covers.find(c => c.kind === 'boot')
    a.root.updateMatrixWorld(true)
    const corner = new T.Vector3(.7, .628, -1.735), closed = a.spoiler.localToWorld(corner.clone())
    boot.pose(boot.arc)
    need(a.spoiler.localToWorld(corner.clone()).y > closed.y + .2, 'wing stayed behind')
    boot.pose(0)
    const coat = a.chassis.geometry, part = a.spoiler.geometry, gold = a.tyres[0].geometry
    const hit = car.spec.collision
    a.wear.rear.crease = .8
    a.wear.wheels[0] = a.wear.missing = 1
    hit.update(car, 14)
    const loose = g.physics.things.find(t => t.name === 'Loose wheel' && t.state !== 'gone')
    need(loose && !a.tyres[0].visible && loose.spec.object.geometry === gold, 'lost rim did not travel with wheel')
    need(a.spoiler.geometry !== part && a.chassis.geometry !== coat, 'impact missed custom parts')
    const { feeder } = town.lift
    feeder.load(a, 1, 1.5)
    need(feeder.tables[0].wheel.geometry === gold, 'lift sent the wrong spare')
    feeder.clear()
    hit.refit(car)
    need(a.tyres[0].visible && a.tyres[0].geometry === gold && a.spoiler.geometry === part &&
      a.chassis.geometry === coat && car.spec.motor.top > stock.top, 'repair stripped upgrades')
    const luggage = all.find(t => t.spec.axles.rack), rack = luggage.spec.axles.rack
    g.customs.get(luggage).install({ engine: 'race' })
    const laden = luggage.spec.motor.top
    rack.spill(luggage, town.site)
    need(!rack.load.visible && luggage.spec.motor.top > laden && luggage.spec.motor.top > rack.motor.top, 'luggage loss erased tune')
    rack.reset(luggage)
    need(luggage.spec.motor.top === laden, 'new load erased tune')
    return { distinct: ids.size, parked: town.parked.length, traffic: all.length - town.parked.length }
  })
  console.log('PASS', report)
})
