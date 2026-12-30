// Leave the sling, walk all the way to the pavement and return by the same
// stairs. No starting teleports, jumping, controller overrides or room skips.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 760, height: 430 })
try {
  if (process.argv.includes('--interrupt')) {
    const exits = await page.evaluate(() => {
      const { game: g, input, step } = clod
      const wait = n => step(n, 1 / 60, false)
      return ['look', 'stop', 'strafe', 'jump'].map(action => {
        bot.clean()
        g.play('single')
        wait(3)
        input.press('KeyE')
        input.release('KeyE')
        wait(25)
        input.press('KeyL')
        wait(80)
        input.release('KeyL')
        wait(3)
        input.press('KeyW')
        wait(26)
        const foot = g.state.fling.foot, w = g.walker
        if (foot.stairHeading === undefined) throw Error('no help on the line')
        if (action === 'look') input.look(9, 0)
        if (action === 'stop') input.release('KeyW')
        if (action === 'strafe') input.press('KeyD')
        if (action === 'jump') { input.press('Space'); input.release('Space') }
        wait(3)
        if (foot.stairHeading !== undefined) throw Error('could not ' + action)
        if (action === 'strafe') input.release('KeyD')
        wait(12)
        if (foot.stairHeading !== undefined) throw Error('took over again after ' + action)
        if (action === 'stop' && Math.hypot(w.vel.x, w.vel.z) > .2) throw Error('kept walking')
        if (action === 'jump' && w.grounded) throw Error('swallowed jump')
        input.release('KeyW')
        return action
      })
    })
    console.log('Left the line', exits)
    assert.deepEqual(errors, [])
  } else if (process.argv.includes('--follow')) {
    const result = await page.evaluate(() => {
      const { game: g, input, step, camera } = clod
      const wait = n => step(n, 1 / 60, false)
      bot.clean()
      g.play('single')
      wait(3)
      input.press('KeyE')
      input.release('KeyE')
      wait(25)
      const b = g.town.buildings[0], { walker: w, guide } = g
      const need = (ok, why) => { if (!ok) throw Error(why + ' ' + JSON.stringify(b.local(w.pos))) }
      // Turn towards the arrows, then use only the forward key. The last
      // part of the walk includes opening the street door normally.
      input.press('KeyL')
      wait(80)
      input.release('KeyL')
      wait(3)
      input.press('KeyW')
      const floors = new Set(), flights = new Set()
      let eye = camera.position.clone(), speed = 0, angle = g.rig.yaw, pan = 0, n = 0
      while (b.local(w.pos).z < 1 && n++ < 1550) {
        wait(1)
        need(g.state.fling?.foot && !w.recovering, 'fell')
        if (guide.inside?.area === 'Hall') floors.add(guide.inside.level)
        if (guide.flight !== null) flights.add(guide.flight)
        speed = Math.max(speed, camera.position.distanceTo(eye) * 60)
        pan = Math.max(pan, Math.acos(Math.min(1, Math.cos(g.rig.yaw - angle))) * 60)
        eye.copy(camera.position)
        angle = g.rig.yaw
        if (n === 155) need(guide.flight === 3, 'failed to follow roof line')
      }
      input.release('KeyW')
      wait(16)
      need(!guide.inside && w.grounded && w.pos.y < 1.35, 'missed street')
      need(guide.inspections.count === 1, 'entered a side room')
      return { floors: [...floors], flights: [...flights], seconds: n / 60, speed, pan }
    })
    console.log('Followed EXIT', result)
    assert.deepEqual(result.flights, [3, 2, 1, 0])
    assert.deepEqual(result.floors, [3, 2, 1, 0])
    assert.ok(result.pan <= 4.81 && result.speed < 19)
    assert.deepEqual(errors, [])
  } else await roundTrip()
} finally { await browser.close() }

async function roundTrip() {
  const trip = await page.evaluate(() => {
    const { game: g, input, step } = clod
    const wait = n => step(n, 1 / 60, false)
    bot.clean()
    g.play('single')
    wait(3)
    input.press('KeyE')
    input.release('KeyE')
    wait(25)
    const b = g.town.buildings[0], { well } = b.shell, { walker, guide } = g
    const { fling } = g.state, here = () => b.local(walker.pos), hall = 6.98
    const roof = b.structure.grid.floors, street = b.shell.doors.find(d => d.outside).thing
    const need = (ok, why) => { if (!ok) throw new Error(why + ' at ' + JSON.stringify(here())) }
    const turn = to => {
      const a = to - b.spec.ry - g.rig.yaw
      input.look(Math.atan2(Math.sin(a), Math.cos(a)) / (0.0022 * input.sensitivity), 0)
      wait(3)
    }
    let maxStep = 0
    const walk = (axis, to) => {
      const sign = Math.sign(to - here()[axis])
      if (Math.abs(to - here()[axis]) < 0.11) return
      turn(axis === 'x' ? sign * Math.PI / 2 : sign < 0 ? 0 : Math.PI)
      input.press('KeyW')
      for (let i = 0; (to - here()[axis]) * sign > 0.105 && i < 300; i++) {
        const y = walker.pos.y
        wait(1)
        maxStep = Math.max(maxStep, Math.abs(walker.pos.y - y))
        need(fling.foot && !walker.recovering, 'fell')
      }
      input.release('KeyW')
      wait(7)
      need(Math.abs(here()[axis] - to) < 0.27, 'blocked going to ' + axis + '=' + to)
    }
    const depth = d => walk('z', -d), across = x => walk('x', x)
    const landing = f => {
      const y = f === roof ? b.spec.h : guide.here?.floors[f]?.y
      need(walker.grounded && Math.abs(here().y - y - 1) < 0.18, 'missed level ' + f)
      if (f === roof) need(guide.roof === b && !guide.inside && guide.flight === null, 'roof counted as an office')
      else need(guide.inside?.area === 'Hall' && guide.inside.level === f && guide.here.floors.length === roof, 'wrong floor')
    }
    const stairs = (from, sign) => {
      across(well.x - sign * 0.64)
      depth(7.96 + well.run * 0.44)
      const lower = Math.min(from, from + sign)
      need(guide.inside?.area === 'Stairs' && guide.flight === lower, 'wrong flight ' + guide.flight + ', expected ' + lower)
      need(walker.grounded && Math.sign(guide.slope(g.rig.heading)) === sign, 'lost stair pitch')
      if (lower === roof - 1) need(map().includes('3 ↔ Roof'), 'wrong roof map')
      depth(7.96 + well.run + 0.64)
      across(well.x + sign * 0.64)
      depth(hall)
      landing(from + sign)
    }
    landing(roof)
    const map = () => document.querySelector('.street canvas').getAttribute('aria-label')
    need(map().includes('Sling roof'), 'missing roof plan')
    across(well.x + 0.64)
    depth(hall)
    for (let i = roof; i > 0; i--) stairs(i, -1)
    need(guide.inspections.count === 0, 'stairs counted as a room')
    across(b.local(street.home.p).x)
    depth(-1.5)
    need(!guide.inside && walker.grounded && here().y < 1.3 && !fling.claim.touched.has(street.id), 'street exit')
    depth(hall)
    for (let i = 0; i < roof; i++) stairs(i, 1)
    depth(3)
    turn(0)
    wait(46)
    need(g.rig.reveal > .99 && map().includes('Sling roof'), 'camera or map stayed indoors')
    const lobby = [...b.shell.rooms.values()].find(r => r.through && r.front)
    need(fling.foot && guide.inspections.count === 1 && guide.inspections.has(lobby), 'only the street lobby should count')
    return { levels: roof, maxStep, y: here().y }
  })
  assert.deepEqual(errors, [])
  assert.ok(trip.maxStep < 0.25, JSON.stringify(trip))
  console.log('Sling to street and back', trip)
}
