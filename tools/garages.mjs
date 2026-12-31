import { visitCustoms } from './visit-customs.mjs'
import { workshops } from '../src/world/garage/locations.ts'

const hz = Number(process.argv[2] ?? 60)
await visitCustoms(hz, async ({ page, shot }) => {
  await page.setViewportSize({ width: 1000, height: 596 })
  await page.evaluate(() => {
    bay.visit()
    const { g, car, town, need, input, wait, until, a, park } = bay
    const south = town.garages.nearest({ x: 838, z: 92 })
    const probe = town.site.add({ name: 'Crossing the drive', nature: 'moved', cover: 'people',
      at: [838, 1, 102.74], value: 0, shapes: [{ kind: 'box', half: [.3, 1, .3] }] })
    wait(.1)
    need(south.accepts(car), 'pavement blocked dispatch')
    probe.body.setTranslation({ x: 838, y: 1, z: 92 }, true)
    wait(.1)
    need(!south.accepts(car), 'pedestrian on lift')
    probe.remove()
    bay.pullIn = i => {
      const lift = town.garages.bays[i + 1]
      const { x, z, name } = lift.place
      const staff = town.districts.rounds.people.filter(p =>
        p.round.name === 'Tyre fitter' && Math.hypot(p.start.x - x, p.start.z - z) < 4)
      need(staff.length === 4 && staff.every(p => p.actor.up), 'missing fitter at ' + name)
      park(car, x, z, i % 2 ? Math.PI : 0)
      wait(.37)
      need(town.lift === lift && lift.hint(g.walker.pos, true)?.includes('Hold'), 'missed ' + name)
      need(!g.guide.showTow, 'tow covered lift at ' + name)
      input.press('Space')
      until(() => lift.busy, .75, 'no interlock at ' + name)
      input.release('Space')
      wait(1.92)
      need(lift.raised > .58 && staff.every(p => p.actor.act === 'tighten'), 'no service at ' + name +
        JSON.stringify([lift.raised, staff.map(p => [p.actor.act, p.actor.at])]))
      need(town.garages.bays.every(b => b === lift || !b.busy && !b.raised), 'duplicate service')
      need(g.moment.pedals === 'held', 'pedals active on lift')
      return name
    }
    bay.finish = () => {
      wait(3.66)
      need(!town.lift.busy && !a.wear.damaged && g.moment.pedals === 'ready', 'drive-off interlock')
    }
  })
  for (const i of workshops.keys()) {
    console.log(await page.evaluate(i => bay.pullIn(i), i))
    if ([0, 2, 5, 7, 9].includes(i)) await shot('east-lift-' + i)
    await page.evaluate(() => bay.finish())
  }
  for (const [x, z] of [[960, -184], [400, 236], [273, 204]]) {
    if (x === 273) await page.setViewportSize({ width: 390, height: 844 })
    const target = await page.evaluate(([x, z]) => {
      const { g, car, town, a, park, wait, tap, need, until } = bay
      g.rig.calm = x === 273
      const lift = town.garages.nearest({ x, z })
      if (x === 273) need(lift.place.name === 'Quay Garage', 'wrong port garage')
      a.tank.litres = 0
      park(car, x, z)
      wait(.65)
      const { recovery } = g.guide
      need(recovery.offer === car && g.guide.showTow, 'no tow at ' + [x, z, lift.place.name])
      tap('KeyT')
      until(() => recovery.active, 1, 'no response to tow')
      wait(.79)
      const at = recovery.truck.root.position
      need(at.x === lift.place.x && at.z === lift.place.z, 'wrong tow destination ' + at.toArray())
      return lift.place
    }, [x, z])
    await shot('east-tow-' + x)
    console.log('tow', target, await page.evaluate(place => {
      const { g, car, town, a, wait, need, until } = bay
      until(() => !g.guide.recovery.active, 4, 'stuck winch')
      const p = car.body.translation()
      need(Math.hypot(p.x - place.x, p.z - place.z) < .05 && a.tank.empty, 'dropped elsewhere')
      wait(.8)
      need(town.lift.busy && town.lift.place.x === place.x, 'automatic service at wrong shop')
      until(() => !a.tank.empty, 4, 'missing reserve fuel')
      need(town.lift.busy && a.tank.litres === a.tank.capacity / 4, 'incorrect delivery ' + a.tank.litres)
      until(() => !town.lift.busy, 2, 'failed to lower')
      wait(.6)
      need(a.tank.percent === 25 && g.moment.pedals === 'ready', 'not ready to drive away')
      return a.tank.litres
    }, target))
  }
})
