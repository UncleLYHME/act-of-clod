// A walk into the hall from the yard, a stop halfway up, a turn and a jump.
// The secret rooms get their own visits with every surprise switched on.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { SECRET_ROOMS } from '../src/world/secret-rooms.ts'
import { FLIGHT, HALL_END } from '../src/world/interiors.ts'
import { WALL } from '../src/world/facade.ts'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 860, height: 480 })
try {
  // Somebody flung in through the rear window will open the room door
  // from the inside. Neither end of a flight may lose space to that leaf.
  const swing = await page.evaluate(({ flight, hall, thickness }) => {
    const { game: g, THREE: T } = clod
    bot.clean()
    g.play('roam')
    const doors = [], ends = []
    for (const b of g.town.buildings) {
      for (const { cell, thing, outside } of b.shell.doors) {
        if (outside) continue
        const { c, r } = b.structure.cell(cell)
        const end = c === (r ? b.structure.grid.cols - 1 : 0)
        const rear = b.shell.well && r === 1
        if (!end && !rear) continue
        const visitor = new T.Vector3(0, 0, 1).applyQuaternion(thing.home.q).add(thing.home.p)
        if (!g.town.doors.open(thing, visitor)) throw new Error('Door already open')
        if (end) ends.push({ b, thing })
        if (rear) doors.push({ b, thing })
      }
    }
    let clearance = Infinity
    for (let i = 0; i < 36; i++) {
      g.town.doors.step(1 / 60)
      for (const { b, thing } of ends) {
        const { body, spec } = thing, w = spec.shapes[0].half[0]
        for (const [x, z] of [[w, .068], [w, -.068], [w - .11, .18], [w - .11, -.18]]) {
          const p = new T.Vector3(x, 0, z).applyQuaternion(body.rotation()).add(body.translation())
          clearance = Math.min(clearance, b.spec.w / 2 - thickness - Math.abs(b.local(p).x))
        }
      }
    }
    const blocked = new Set()
    for (const { b, thing } of doors) {
      const { body, spec } = thing, [w, , d] = spec.shapes[0].half
      const corners = []
      for (const x of [-w, w]) for (const z of [-d, d]) {
        const p = new T.Vector3(x, 0, z).applyQuaternion(body.rotation()).add(body.translation())
        corners.push(b.local(p))
      }
      const xs = corners.map(p => p.x - b.shell.well.x)
      if (Math.min(...xs) < flight && Math.max(...xs) > -flight && corners.some(p => p.z > -hall - 0.15)) {
        blocked.add(b.spec.name)
      }
    }
    return { checked: doors.length, blocked: [...blocked], ends: ends.length, clearance }
  }, { flight: FLIGHT, hall: HALL_END, thickness: WALL })
  console.log('Clear stair openings from the room side', swing)
  assert.equal(swing.checked, 456)
  assert.deepEqual(swing.blocked, [])
  assert.ok(swing.ends >= 210 && swing.clearance > .18)
  const fromRooms = await page.evaluate(({ flight, hall }) => {
    const { game: g, input, THREE: T, step } = clod
    const wait = frames => step(frames, 1 / 60, false)
    const visited = []
    for (const b of g.town.buildings) {
      const well = b.shell.well
      if (!well || b.spec.base) continue
      bot.clean()
      g.play('single')
      wait(3)
      const first = b.structure.index({ r: 1, c: 0, f: 0 })
      const door = b.shell.doors.find(d => d.cell === first && !d.outside).thing
      const x = b.local(door.home.p).x
      g.stroll(new T.Vector3(...b.to(x, 0.6, -hall - 1.2)), -b.spec.ry, false, () => {})
      wait(3)
      const here = () => b.local(g.walker.pos)
      const move = (key, reached) => {
        input.press(key)
        try { for (let i = 0; i < 130 && !reached(here()); i++) wait(1) }
        finally { input.release(key) }
        wait(5)
        if (!reached(here()) || !g.state.fling?.foot) throw new Error(b.spec.name + ' ' + key + ' ' + JSON.stringify(here()))
      }
      if (here().z >= -hall || door.stirred) throw new Error('Not behind a closed door at ' + b.spec.name)
      move('KeyS', p => p.z >= -7.09)
      if (!door.stirred || door.home.p.distanceTo(door.body.translation()) < .45) throw new Error('Never opened at ' + b.spec.name)
      move('KeyD', p => p.x >= well.x - flight / 2 - 0.09)
      move('KeyW', p => p.z < -hall - 1.45)
      if (door.state !== 'home' || here().y < 1.5 || !g.walker.onStairs) throw new Error('No clear climb at ' + b.spec.name)
      visited.push(b.spec.name)
    }
    return visited.length
  }, { flight: FLIGHT, hall: HALL_END })
  assert.equal(fromRooms, 23)
  console.log('Walked out of the rear room and up the stairs at', fromRooms, 'addresses')
  const checks = await page.evaluate(() => {
    const { game: g, step, input, THREE: T } = clod
    const wait = n => step(n, 1 / 60, false), out = [], w = g.walker
    const need = (ok, why) => { if (!ok) throw new Error(why) }
    for (const i of [0, 4, 13, 16, 20, 22]) {
      bot.clean()
      g.play('single')
      wait(3)
      const b = g.town.buildings[i], { spec, shell } = b, { well } = shell
      const rear = shell.doors.find(d => d.thing.name === 'Back door').thing
      const start = new T.Vector3(...b.to(b.local(rear.home.p).x, 0.75, -spec.d - 1))
      const at = () => b.local(w.pos), state = () => spec.name + ' ' + JSON.stringify(at())
      g.stroll(start, Math.PI - spec.ry, false, () => {})
      wait(3)
      const travel = (key, until) => {
        input.press(key)
        for (let n = 0; n < 375 && !until(at()); n++) wait(1)
        input.release(key)
        wait(7)
        need(until(at()) && g.state.fling?.foot, key + ' stopped at ' + state())
      }
      const turn = to => {
        const angle = to - spec.ry - g.rig.yaw, delta = Math.atan2(Math.sin(angle), Math.cos(angle))
        if (i === 4) {
          // Turn around the landing without a mouse. A quarter turn takes
          // two thirds of a second at the default speed.
          const key = delta > 0 ? 'KeyL' : 'KeyJ'
          input.press(key)
          wait(Math.round(Math.abs(delta) * 80 / Math.PI))
          input.release(key)
          need(Math.cos(g.rig.yaw + spec.ry - to) > 0.999, 'key turn at ' + state())
        } else {
          for (let n = 0; n < 24; n++) { input.look(delta / (24 * 0.0022 * input.sensitivity), 0); wait(1) }
        }
        wait(2)
      }
      travel('KeyW', p => p.z >= -7.07)
      need(g.guide.inside?.area === 'Hall' && g.rig.reveal === 0, 'missing hall at ' + state())
      // Leave the rear door open, and walk straight across its swing.
      turn(-Math.PI / 2)
      travel('KeyW', p => p.x <= well.x - 0.54)
      turn(0)
      travel('KeyW', p => -p.z > 7.96 + well.run * 0.46)
      const rest = w.pos.clone()
      wait(135)
      const drift = rest.distanceTo(w.pos)
      need(drift < 0.01 && w.grounded && g.guide.inside?.area === 'Stairs', 'slid ' + drift + ' at ' + state())
      travel('KeyW', p => -p.z >= 7.96 + well.run + 0.54)
      turn(Math.PI / 2)
      travel('KeyW', p => p.x >= well.x + 0.54)
      turn(Math.PI)
      travel('KeyW', p => p.z >= -7.07)
      need(g.guide.inside?.level === 1 && w.grounded, 'missed landing at ' + state())
      const y = w.pos.y
      input.press('Space')
      input.release('Space')
      wait(12)
      const rise = w.pos.y - y
      wait(90)
      need(rise > 0.3 && Math.abs(w.pos.y - y) < 0.05 && w.grounded, 'bad jump at ' + state())
      need(document.querySelector('.street canvas').getAttribute('aria-label').includes('Floor 1'), 'wrong floor plan')
      out.push([spec.name, { drift, rise }])
    }
    return out
  })
  for (const [name, q] of checks) console.log(name, 'rest drift', q.drift.toFixed(3), 'jump at 200 ms', q.rise.toFixed(2))

  // The pause frame itself is rendered. A mismatched orientation or FOV
  // here would flash a view through the walls before the next simulation step.
  const roomView = () => page.evaluate(() => {
    const { camera, game: g } = clod
    return [...camera.position.toArray(), ...camera.quaternion.toArray(), camera.fov, g.rig.heading,
      g.rig.reveal, ...g.walker.pos.toArray(), g.rig.share, ...camera.projectionMatrix.elements]
  })
  const before = await roomView()
  assert.equal(before[9], 0)
  for (const key of ['m', 'p']) {
    await page.keyboard.press(key)
    await page.evaluate(() => clod.step(96, 1 / 60, false))
    assert.ok(await page.locator(key === 'm' ? '.floor-plan' : '.keypad').count())
    assert.deepEqual(await roomView(), before, 'camera wandered behind ' + key)
    if (key === 'p') {
      await page.locator('[data-digit="4"]').click()
      await page.getByRole('button', { name: 'Done', exact: true }).click()
      await page.locator('.keypad').waitFor()
      assert.deepEqual(await roomView(), before, 'settings shifted the view while paused indoors')
    }
    await page.keyboard.press(key)
    await page.evaluate(() => clod.step(1, 1 / 60, false))
    assert.deepEqual(await roomView(), before, 'camera jumped returning from ' + key)
  }
  console.log('Floor plan and pause preserve the exact first-person view')

  const crossings = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const wait = n => step(n, 1 / 60, false)
    const office = g.guide.addresses.find(a => a.building.spec.name === 'Regional head office')
    let count = 0
    for (const { building: b, y, level } of office.floors) {
      bot.clean()
      g.setting({ mode: 'single', time: 'day', weather: 'snow' })
      g.play('single')
      wait(4)
      const { x, end } = b.shell.well, length = b.spec.d - end
      const here = () => b.local(g.walker.pos)
      const require = (ok, what) => {
        if (!ok) throw new Error(what + ' on floor ' + level + ' at ' + JSON.stringify(here()))
      }
      g.stroll(new T.Vector3(...b.to(x, y + 0.22, -end - length / 4)), -b.spec.ry, false, () => {})
      wait(30)
      const check = room => {
        const inside = g.guide.inside
        require(g.state.fling?.foot && g.walker.grounded && inside?.level === level, 'Wrong landing')
        require(g.walker.grip === 1 && g.town.indoors(g.walker.pos), 'Snow in the building')
        if (level === 2) require(inside.area === 'Office', 'Lost boardroom')
        else if (room) require(inside.suite?.number === level * 100 + room && inside.suite.visited, 'Missed room ' + room)
        else require(inside.area === 'Hall' && !inside.suite && !b.roomAt(g.walker.pos), 'Hall counted as a visit')
      }
      const walk = (axis, target) => {
        const sign = Math.sign(target - here()[axis])
        const key = axis === 'z' ? 'KeyW' : sign < 0 ? 'KeyA' : 'KeyD'
        input.press(key)
        try {
          for (let i = 0; (target - here()[axis]) * sign > 0.1 && i < 140; i++) wait(1)
        } finally { input.release(key) }
        wait(7)
        require(Math.abs(here()[axis] - target) < 0.21, 'Blocked on the way to ' + axis + '=' + target)
      }
      check(0)
      if (level === 2) continue
      for (const side of [-1, 1]) {
        if (side > 0) walk('z', -end - length * 0.75)
        check(0)
        for (const e of [side, -side]) {
          walk('x', x + e * 1.95)
          check(e < 0 ? 2 : 4)
          walk('x', x)
          check(0)
          count++
        }
      }
    }
    return count
  })
  assert.equal(crossings, 20)
  console.log('Boardroom and', crossings, 'office arches in both directions')

  for (const [key, { secret }] of Object.entries(SECRET_ROOMS)) {
    const [name, c, r, f] = key.split('|')
    const result = await page.evaluate(({ name, c, r, f, secret }) => {
      const { game: g, step, input, save, THREE: T } = clod, wait = n => step(n, 1 / 60, false)
      bot.clean()
      g.play('single')
      wait(3)
      const b = g.town.buildings.find(p => p.spec.name === name)
      const cell = b.structure.index({ c, r, f }), bay = b.shell.bay(cell), suite = b.shell.rooms.get(cell)
      g.stroll(new T.Vector3(...b.to(bay.x, bay.y0 + 0.28, -6.96)), Math.PI - b.spec.ry, false, () => {})
      wait(4)
      const before = suite.visited, fling = g.state.fling
      input.press('KeyW')
      for (let i = 0; i < 96 && !suite.visited; i++) wait(1)
      input.release('KeyW')
      let tossed = false
      for (let i = 0; i < 170; i++) { wait(1); tossed ||= !fling.foot }
      const saved = JSON.parse(localStorage.getItem('act-of-clod.v1'))
      return { before, visited: suite.visited, found: save.secrets.includes(secret) && saved.secrets.includes(secret), tossed, blasts: fling.blasted }
    }, { name, c: +c, r: +r, f: +f, secret })
    assert.ok(!result.before && result.visited && result.found, secret + ' ' + JSON.stringify(result))
    if (['model', 'saucer', 'goose', 'shark'].includes(secret)) assert.ok(result.tossed, secret)
    if (secret === 'tnt') assert.ok(result.blasts, secret)
    console.log('Found', secret)
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
