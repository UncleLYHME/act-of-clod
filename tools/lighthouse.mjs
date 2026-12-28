// Real thumb presses on the two wooden doors, then three complete turns
// of the helix each way, with the camera and claim following the walk.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 928, height: 516 })
try {
  const report = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T, camera } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = code => { input.press(code); input.release(code) }
    g.setting({ time: 'night', weather: 'rain' })
    g.play('roam')
    wait(10)
    const { tower, harbour, doors } = g.town, { light } = harbour
    const w = g.walker, p = w.pos, events = []
    const sound = g.sound.play.bind(g.sound)
    g.sound.play = (name, cue) => {
      if (['hinge', 'latch', 'shut', 'foghorn'].includes(name) && cue?.at && [light.horn, light.door, tower.door].some(t => t.home.p.distanceTo(cue.at) < 1.7)) events.push(name)
      sound(name, cue)
    }
    const place = (door, side = 1) => {
      const at = door.home.p.clone()
      at.y -= 1.284
      at.z += side * 1.11
      g.stroll(at, side === 1 ? 0 : Math.PI, false, () => {})
      wait(38)
      events.length = 0
      return g.state.fling
    }
    const need = (ok, why) => {
      const f = g.state.fling?.foot
      if (!ok) throw Error(why + ' ' + JSON.stringify({ p, events, yaw: g.rig.yaw, phase: f?.doorway.touch?.phase, offer: f?.doorway.action, grounded: w.grounded }))
    }
    const holds = []
    for (const door of [tower.door, light.door]) {
      const f = place(door), d = f.foot.doorway
      need(d.action === 'Open' && d.nearby === door, door.name + ' missing latch')
      tap('KeyC')
      wait(19)
      input.press('KeyW')
      for (let n = 0; n < 180 && p.z - door.home.p.z > -.51; n++) wait()
      input.release('KeyW')
      wait(5)
      need(d.action === 'Close' && p.z < door.home.p.z - .49, door.name + ' entrance')
      tap('KeyC')
      let held = 0
      for (let n = 0; n < 225 && doors.swing(door); n++) {
        wait()
        if (doors.swing(door)?.closing && g.ragdoll.reach?.curl === 1 && d.touch?.door === door && d.touch?.manual) held++
      }
      need(!door.stirred && held > 30 && events.join() === 'latch,hinge,shut' && !f.claim.total, door.name + ' held ' + held)
      holds.push(held)
    }
    const loops = []
    let cameraStep = 0, fastestTurn = 0
    for (const sprint of [false, true]) {
      const f = place(light.door)
      let angle = Math.atan2(p.x + 18, p.z + 190), turn = 0
      const before = camera.position.clone(), facing = camera.quaternion.clone()
      const stride = () => {
        wait()
        const a = Math.atan2(p.x + 18, p.z + 190)
        turn += Math.atan2(Math.sin(a - angle), Math.cos(a - angle))
        angle = a
        cameraStep = Math.max(cameraStep, before.distanceTo(camera.position))
        fastestTurn = Math.max(fastestTurn, facing.angleTo(camera.quaternion))
        before.copy(camera.position)
        facing.copy(camera.quaternion)
        need(w.on && !f.claim.hurt.size, 'lost footing')
        if (p.y > 3 && p.y < 19) need(g.town.indoors(p) && !g.rig.reveal && w.grip === 1, 'exposed on stairs')
      }
      input.press('KeyW')
      for (let i = 0; i < 1100 && (p.z > -190 || p.y < 19.84); i++) {
        if (i === 140 && sprint) input.press('ShiftLeft')
        stride()
      }
      input.release('KeyW')
      input.release('ShiftLeft')
      wait(35)
      const up = turn / (2 * Math.PI)
      need(up > 3.1 && up < 3.4 && w.grounded && p.y > 19.84 && !g.town.indoors(p), 'missed lantern')
      need(!light.door.stirred && events.includes('shut'), 'door stayed open')
      const earned = f.claim.total
      const lens = light.rotor.rotation.y
      tap('KeyQ')
      wait(9)
      need(!events.includes('foghorn'), 'premature foghorn')
      wait(4)
      need(events.includes('foghorn') && light.button.position.z < .322, 'did not press horn')
      wait(130)
      tap('KeyQ')
      wait(37)
      need(events.filter(name => name === 'foghorn').length === 2 && f.claim.total - earned === 1875, 'wrong horn count or award')
      need(Math.abs(light.rotor.rotation.y - lens) > 1.52 && light.button.position.z === .348, 'lamp or switch frozen')
      // Back down one time and face downhill the next.
      if (sprint) { input.look(Math.PI / (.0022 * input.sensitivity), 0); wait(26) }
      const key = sprint ? 'KeyW' : 'KeyS'
      before.copy(camera.position)
      facing.copy(camera.quaternion)
      input.press(key)
      for (let i = 0; i < 1160 && p.z < -183.88; i++) stride()
      input.release(key)
      wait(166)
      need(Math.abs(turn) < .4 && p.y < 2 && p.z > -184 && Math.abs(p.x + 18) < 1, 'missed exit')
      need(!light.door.stirred && events.filter(name => name === 'shut').length === 2, 'failed to latch after exit')
      loops.push(up)
    }
    // A glance out a window must stick, even while forward is held.
    const glance = place(light.door).foot
    input.press('KeyW')
    wait(211)
    need(glance.stairHeading !== undefined, 'no guidance on climb')
    input.look(Math.PI / (4 * .0022 * input.sensitivity), 0)
    wait()
    const chosen = g.rig.yaw
    wait(24)
    need(glance.stairHeading === undefined && Math.abs(chosen - g.rig.yaw) < .002, 'look taken over ' + (g.rig.yaw - chosen))
    input.release('KeyW')
    wait(12)
    // The landing is already outdoors but the line still guides the
    // last few steps to the horn. A look there must work identically.
    g.stroll(new T.Vector3(-15.94, 19.1, -189.15), 0, false, () => {})
    wait(37)
    const landing = g.state.fling.foot
    input.press('KeyW')
    wait(2)
    need(landing.stairHeading !== undefined && !g.town.indoors(p), 'not on guided gallery section')
    input.look(Math.PI / (4 * .0022 * input.sensitivity), 0)
    wait()
    const view = g.rig.yaw
    wait(13)
    need(landing.stairHeading === undefined && Math.abs(view - g.rig.yaw) < .002, 'gallery look taken over ' + (g.rig.yaw - view))
    input.release('KeyW')
    wait(12)
    // Ramming the clock tower at a run rattles the real clapper,
    // without earning the dive that belongs to the rope upstairs.
    g.stroll(new T.Vector3(0, .22, -85.34), 0, false, () => {})
    wait(28)
    const notes = []
    g.sound.play = (name, cue) => {
      if (name === 'bell' && cue?.at && tower.bell.home.p.distanceTo(cue.at) < .05) {
        notes.push(Math.abs(tower.peal.swing.tongue - tower.peal.swing.shell))
      }
      sound(name, cue)
    }
    input.press('ShiftLeft')
    input.press('KeyW')
    wait(33)
    input.release('ShiftLeft')
    input.release('KeyW')
    wait(60)
    need(tower.door.knocked && notes.length === 1 && Math.abs(notes[0] - .452) < .001 && !tower.board.open, 'knock ' + notes)
    need(cameraStep < .34 && fastestTurn < .103, 'camera jump ' + [cameraStep, fastestTurn])
    return { holds, loops, cameraStep, fastestTurn }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', report)
} finally { await browser.close() }
