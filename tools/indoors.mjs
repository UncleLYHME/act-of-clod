// One continuous trip per address. Enter through the street door, try every
// room on the way up, then take all the stairs back down and leave by the yard.
// --street does the nearest block from the real spawn with all the town life on.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 640, height: 360 })
try {
  const street = process.argv[2] === '--street'
  const plans = await page.evaluate(() => clod.game.town.buildings.flatMap((b, i) => b.spec.base ? [] : [i]))
  const requested = street ? [4] : process.argv.slice(2).map(Number)
  let rooms = 0, flights = 0, failed = 0
  for (const i of requested.length ? requested : plans) {
    const result = await page.evaluate(({ i, street }) => {
      const { game: g, input, step, THREE: T } = clod
      const wait = n => step(n, 1 / 60, false)
      if (!street) bot.clean()
      g.play(street ? 'roam' : 'single')
      wait(3)
      const b = g.town.buildings[i], f = b.shell.doors.find(d => d.outside).thing
      const front = b.local(f.home.p).x, angle = -b.spec.ry
      const start = f.home.p.clone().setY(0.76).add(new T.Vector3(Math.sin(b.spec.ry), 0, Math.cos(b.spec.ry)).multiplyScalar(1.12))
      if (street) input.look((angle - g.rig.yaw) / (0.0022 * input.sensitivity), 0)
      else g.stroll(start, angle, false, () => {})
      const fling = g.state.fling
      // Isolate walking from the separate secret-room tests. The goose, shark
      // and miniature sling deliberately throw you back out of the building.
      const secret = g.town.site.events.secret
      if (!street) g.town.site.events.secret = () => {}
      wait(3)
      const w = g.walker, hall = 6.98, well = b.shell.well
      const coords = () => {
        const p = b.local(w.pos)
        return { x: p.x, z: -p.z, y: p.y }
      }
      const need = (ok, why) => { if (!ok) throw new Error(why) }
      const move = (axis, to) => {
        const direction = Math.sign(to - coords()[axis])
        if (Math.abs(to - coords()[axis]) <= 0.11) return
        const key = 'Key' + (axis === 'x' ? (direction > 0 ? 'D' : 'A') : (direction > 0 ? 'W' : 'S'))
        input.press(key)
        let n = 0
        try {
          while ((to - coords()[axis]) * direction > 0.105 && ++n < 455 && fling.foot) wait(1)
        } finally { input.release(key) }
        wait(7)
        need(fling.foot && Math.abs(coords()[axis] - to) < 0.27, 'stuck heading to ' + axis + '=' + to)
      }
      const line = x => move('x', x), depth = z => move('z', z)
      const levels = []
      for (const part of g.town.buildings.filter(k => k.spec.name === b.spec.name)) {
        for (let floor = 0; floor < part.structure.grid.floors; floor++) {
          const cells = [...part.shell.rooms].filter(([i]) => part.structure.cell(i).f === floor)
          levels.push({ floor: part.shell.bay(cells[0][0]).y0, cells, part })
        }
        if (part.spec.h === 8.4) levels.push({ floor: 8.4, cells: [], part })
      }
      let walked = 0, climbed = 0, check = 'entrance'
      const stairs = sign => {
        line(well.x - sign * 0.64)
        depth(7.96 + well.run + 0.64)
        line(well.x + sign * 0.64)
        depth(hall)
        climbed++
      }
      const level = (f, y) => {
        const p = coords()
        need(Math.abs(p.y - y - 1.03) < 0.16 && w.grounded && g.guide.inside?.level === f, 'missed landing ' + f)
      }
      try {
        if (street) {
          need(g.town.life.wild && g.town.life.traffic.most > 0, 'missing street life')
          need(b.spec.name === '2 Excess Avenue' && w.pos.distanceTo(start) > 1, 'wrong start')
          line(front)
        } else need(start.distanceTo(w.pos) < 0.62, 'could not start at front door')
        depth(hall)
        for (const [f, { floor, cells, part }] of levels.entries()) {
          check = 'up to floor ' + f
          if (f) stairs(1)
          level(f, floor)
          for (const [index, room] of cells) {
            check = room.name
            const bay = part.shell.bay(index)
            line(bay.x + room.doorX)
            depth(room.front ? 5.02 : 8.94)
            need(room.visited && part.roomAt(w.pos) === room && g.guide.inside?.suite === room, 'wrong room')
            need(g.guide.inspections.has(room), 'missing room stamp')
            need(room.partition?.cell === index && room.partition.up, 'missing door plaque')
            walked++
            depth(hall)
          }
          need(g.seals.checks.count === cells.length, 'incorrect inspection seals on landing ' + f)
        }
        for (let f = levels.length - 2; f >= 0; f--) {
          check = 'down to floor ' + f
          stairs(-1)
          level(f, levels[f].floor)
        }
        check = 'back door'
        line(front)
        depth(b.spec.d + 0.84)
        need(!g.seals.checks.visible, 'seals still drawn outside')
        const broken = levels.flatMap(l => l.part.shell.doors).filter(d => fling.claim.touched.has(d.thing.id))
        need(!broken.length, 'billed for opening a door')
        const address = g.guide.addresses.find(a => a.building === b)
        need(g.guide.inspections.count === walked && g.guide.inspections.progress(address) === '✓', 'incomplete checklist')
        need(fling.claim.lines.filter(l => l.text === 'Every room · ' + address.name && l.amount === 2500).length === 1, 'missing or duplicate address bonus')
        need(fling.claim.lines.filter(l => /floor complete|Floor \d+ complete/.test(l.text)).length === levels.filter(l => l.cells.length).length - 1, 'floor bonuses')
        return { name: b.spec.name, walked, climbed }
      } catch (e) {
        const touching = Array.from({ length: w.legs.numComputedCollisions() }, (_, n) => {
          const c = w.legs.computedCollision(n)?.collider
          return c && w.physics.ownerOf(c)?.thing?.name
        })
        return { name: b.spec.name, walked, climbed, check, error: e.message, at: coords(),
          look: g.rig.heading, now: g.guide.inside?.suite?.room.name, onFoot: !!fling.foot, touching }
      } finally {
        g.town.site.events.secret = secret
      }
    }, { i, street })
    if (result.error) { console.error('FAIL', i, JSON.stringify(result)); failed++ }
    else console.log('PASS', i, result.name, result.walked, 'rooms,', result.climbed, 'stair journeys')
    rooms += result.walked
    flights += result.climbed
  }
  console.log({ rooms, flights, failed })
  assert.deepEqual(errors, [])
  assert.equal(failed, 0)
  if (!requested.length) {
    assert.equal(rooms, await page.evaluate(() => clod.game.town.buildings.reduce((n, b) => n + b.shell.rooms.size, 0)))
    assert.equal(plans.length, 24)
  }
} finally { await browser.close() }
