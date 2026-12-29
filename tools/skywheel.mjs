// Board using the ramp. Hold W into the button, ride for an entire
// revolution, then try jumping and walking into the guard in motion.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 832, height: 468 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, camera, THREE } = clod
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const tap = (k) => { input.press(k); input.release(k) }
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(9)
    const { town, walker: w } = g, wheel = town.wheel, { run, first, cars } = wheel
    const body = first.body.body, start = first.body.home.p
    const events = wheel.s.events, say = events.reward, play = g.sound.play.bind(g.sound)
    const bonuses = [], heard = []
    events.reward = (text, k) => { if (text === 'Full circle') bonuses.push(k); say(text, k) }
    g.sound.play = (s, o) => { heard.push(s); play(s, o) }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ p: w.pos, v: w.vel, on: w.floor?.name, phase: run.phase, t: run.elapsed,
        car: body.translation(), lens: camera.position, bonus: bonuses }))
    }
    // Probe a red spoke on both faces of the wheel and the open gap beside it.
    // The axial ray starts inside the wheel, out of reach of the A frames.
    const spoke = () => {
      const spokes = wheel.wheel.spokes, centre = spokes.home.p
      const ray = new THREE.Vector3(0, 0, -1)
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), run.angle)
      const v = new THREE.Vector3(-3.231, -4.193, 0).applyQuaternion(q)
      const gap = new THREE.Vector3(0, -5.3, 0).applyQuaternion(q)
      for (const sign of [-1, 1]) {
        ray.z = sign
        const probe = pt => g.physics.world.castRay({ origin: pt, dir: ray, pointAt: () => pt }, 1.75, true)
        const hit = probe(v.clone().add(centre)), through = probe(gap.clone().add(centre))
        need(hit && hit.collider.parent().handle === spokes.body.handle && !through, 'moving spokes')
      }
    }
    spoke()
    // The tapered leg itself should stop a throw. The space on either
    // side, previously filled in by the old truss, must be clear.
    const frame = g.physics.things.find(t => t.name === 'Skywheel')
    for (const side of [-1, 1]) for (const face of [-1, 1]) {
      const inside = x => frame.colliders.some(c => c.containsPoint(new THREE.Vector3(x, 9.015, start.z + face * 2.324)))
      need(inside(side * 3.805) && !inside(side * 3.356) && !inside(side * 4.254), 'leg and collision disagree')
    }
    for (const i of [1, 11]) {
      const loose = cars[i].body
      loose.loosen()
      wait(78)
      const y = loose.body.translation().y
      need(wheel.crashed && y < .81 && y > .19, 'loose carriage caught on the wheel ' + [i, y])
      town.reset()
      wait(8)
      spoke()
    }
    const sealed = (closed) => {
      const q = body.translation()
      for (const x of [-.24, .24]) for (const y of [.39, 1.58]) {
        const p = new THREE.Vector3(x, y, -1.198).applyQuaternion(body.rotation()).add(q)
        need(first.body.colliders.some(c => c.containsPoint(p)) === closed, 'door clearance ' + y)
      }
    }
    const [attendant, ...visitors] = wheel.queue.people
    g.stroll(new THREE.Vector3(-1.43, .08, 145.23), -Math.PI / 2, false, () => {})
    wait(46)
    tap('KeyQ')
    wait(38)
    need(!attendant.up && visitors.every(a => a.up && a.act === 'cower'), 'no reaction at the arch')
    town.reset()
    const board = () => {
      g.stroll(new THREE.Vector3(0, .09, start.z - 9), Math.PI, false, () => {})
      wait(24)
      need(attendant.up && attendant.act === 'wave', 'missed greeting')
      input.press('KeyW')
      wait(Math.round(3.29 * hz))
      input.release('KeyW')
      wait(15)
      need(w.floor === first.body && wheel.clear() && run.phase === 'ready' && !g.rig.reveal, 'missed button')
    }
    board()
    sealed(false)
    const cue = () => g.moment?.ride
    // A hand reaching down from the inner edge of a bench may touch
    // the button. The interlock needs both feet on the cabin floor.
    w.start(new THREE.Vector3(.816, start.y + .458, start.z + .675), Math.PI + 1.87, false)
    g.rig.onFoot(w.pos, -1.87)
    wait(22)
    g.rig.yaw = -1.32
    g.rig.pitch = -1.16
    need(w.grounded && w.pos.y > start.y + 1.24 && !wheel.clear() && cue() && !cue().action, 'invited to ride from the bench')
    board()
    need(cue()?.action === 'Ride' && !cue().exit, 'no button hint at dispatch')
    tap('KeyQ')
    wait(16)
    need(run.phase === 'closing' && first.button.position.z > .83, 'button did not move')
    input.press('KeyS')
    wait(42)
    input.release('KeyS')
    wait(54)
    need(run.phase === 'ready' && !run.angle && !run.bar && w.pos.z < start.z - 1.25, 'pinned by the moving guard')
    sealed(false)
    board()
    const point = w.pos.clone().sub(start)
    tap('KeyQ')
    let top = 0, shift = 0, drift = 0
    const last = camera.position.clone(), at = new THREE.Vector3()
    let riding = 0, apex = 0
    const paused = () => {
      const pos = camera.position.clone(), q = camera.quaternion.clone(), time = run.elapsed
      tap('KeyP')
      wait(hz)
      need(run.elapsed === time && camera.position.distanceTo(pos) < 1e-5 && q.angleTo(camera.quaternion) < 1e-5, 'camera moved on pause')
      tap('KeyP')
      wait()
    }
    for (let frame = 0; frame < 2080; frame++) {
      wait()
      if (run.phase === 'rolling') {
        const p = body.translation()
        top = Math.max(top, p.y - start.y)
        drift = Math.max(drift, at.copy(w.pos).sub(p).distanceTo(point))
        shift = Math.max(shift, camera.position.distanceTo(last))
        need(wheel.aboard && w.grounded && w.floor === first.body && drift < .01 && !g.rig.reveal, 'slid off')
        if (!(riding % 90)) { sealed(true); spoke() }
        if (riding === 120) need(visitors.some(a => a.act === 'film') && visitors.some(a => a.act === 'wave'),
          'the queue ignored the rider')
        if (run.height > 26.4) {
          if (!apex++) paused()
          need(cue() && !cue().action && !cue().exit, 'ride controls at the top')
          const eye = camera.position.clone().sub(p)
          const dir = camera.getWorldDirection(at)
          need(eye.z < -.56 && eye.z > -.81 && eye.y > 1.55 && eye.y < 1.68 &&
            dir.y < -.42 && dir.y > -.55 && dir.z < -.8, 'missed the skyline')
        }
        need(run.bar === 1 && Math.abs(first.guard.position.y - .946) < .001, 'unlatched')
        if (run.elapsed > 3) need(Math.cos(g.rig.yaw) > .99, 'facing away from the town')
        riding++
      }
      last.copy(camera.position)
      if (riding && run.phase === 'ready') break
    }
    sealed(false)
    need(riding > 1800 && apex > 100 && top > 26.79 && shift < .1 && run.phase === 'ready', 'did not complete a smooth revolution')
    need(bonuses.join() === '1500' && ['ding', 'roller', 'latch'].every(e => heard.includes(e)), 'no reward or bell')
    need(cue()?.exit === 'W' && !cue().action, 'offered another ride through the back of the player')
    input.press('Key' + cue().exit)
    wait(176)
    input.release('KeyW')
    wait(27)
    need(w.grounded && w.pos.z < start.z - 9 && g.rig.reveal > .98, 'stuck at exit')

    need(!cue() && !wheel.unloading, 'held the exit prompt on the midway')
    hz = 30
    g.rig.yaw = Math.PI
    input.press('KeyW')
    wait(99)
    input.release('KeyW')
    wait(18)
    need(wheel.clear(), 'returning from exit')
    tap('KeyQ')
    let air = 0, peak = 0, forward = 0, across = 0
    for (let frame = 0; frame < 1030; frame++) {
      if (frame === 141) tap('Space')
      if (frame === 197) input.press('KeyD')
      if (frame === 253) input.release('KeyD')
      if (frame === 323) input.press('KeyA')
      if (frame === 352) input.release('KeyA')
      if (frame === 382) input.press('KeyW')
      if (frame === 453) input.press('ShiftLeft')
      if (frame === 474) tap('Space')
      if (frame === 512) input.press('KeyA')
      if (frame === 572) input.release('KeyW')
      if (frame === 610) input.release('KeyA')
      if (frame === 642) input.press('KeyS')
      if (frame === 695) input.release('KeyS')
      if (frame === 702) input.release('ShiftLeft')
      if (frame === 730) {
        const dir = camera.getWorldDirection(at).clone()
        input.look(.34 / (.0022 * input.sensitivity), .093 / (.0022 * input.sensitivity))
        wait()
        const aimed = camera.getWorldDirection(at).clone()
        wait(82)
        need(aimed.y < dir.y - .064 && aimed.x > .26 && aimed.angleTo(camera.getWorldDirection(at)) < .002, 'fought manual aim')
      }
      wait()
      if (run.phase !== 'rolling') continue
      if (!w.grounded) air++
      const eye = camera.position.clone().sub(body.translation())
      need(eye.y < 1.99 && eye.y > 1.45 && eye.z > -.81 && eye.z < .71, 'lens through roof or bar')
      const offset = at.copy(w.pos).sub(body.translation())
      peak = Math.max(peak, offset.y - .88)
      forward = Math.max(forward, -offset.z)
      across = Math.max(across, Math.abs(offset.x))
      need(wheel.aboard && wheel.inside(w.pos) && offset.y > .879 && offset.y < 1.326 &&
        Math.abs(offset.x) < .639 && offset.z > -.674 && offset.z < .689, 'through the guard')
    }
    need(peak > .4 && forward > .65 && across > .62, 'never reached a rail or roof')
    need(air > 12 && air < 36 && bonuses.length === 1 && run.phase === 'ready', 'repeat or jump')

    board()
    tap('KeyQ')
    wait(11)
    need(run.phase === 'closing', 'third boarding')
    town.reset()
    wait()
    need(run.phase === 'ready' && !run.bar && first.guard.position.y > 2.1, 'stuck bar after reset')
    board()
    g.rig.calm = true
    tap('KeyQ')
    wait(326)
    need(Math.cos(g.rig.yaw) < -.99 && Math.abs(w.pos.z - camera.position.z) < .01, 'automatic lean on calm')
    g.rig.calm = false
    need(run.phase === 'rolling' && w.pos.y > 14, 'missed high point')
    cars[7].body.loosen()
    wait(15)
    need(run.phase === 'rolling' && visitors.every(a => a.act === 'cower'), 'missed the falling carriage')
    for (let i = 0; i < 702; i++) {
      wait()
      if (wheel.crashed) need(visitors.every(a => a.act !== 'cower'), 'late reaction to the stop')
    }
    need(wheel.crashed && run.phase === 'halted' && w.grounded && w.floor === first.body &&
      w.pos.y < 1.63 && !run.bar && bonuses.length === 1, 'failed to unload after damage')
    town.reset()
    wait(5)
    need(!wheel.crashed && cars.every(c => c.body.state === 'home' && at.copy(c.body.body.translation()).distanceTo(c.body.home.p) < .001), 'car off spindle')
    board()
    tap('KeyQ')
    wait(13)
    cars[4].body.loosen()
    wait(51)
    need(wheel.crashed && run.phase === 'halted' && !run.angle && !run.bar && bonuses.length === 1, 'damage during closing')
    town.reset()
    wait(8)
    board()
    tap('KeyQ')
    wait(321)
    need(run.phase === 'rolling' && wheel.aboard, 'missed last launch')
    first.body.loosen()
    wait(6)
    need(wheel.crashed && run.phase === 'halted' && !wheel.aboard && !wheel.carrier(w.pos) && bonuses.length === 1, 'followed a wrecked car')
    spoke()
    sealed(true)
    wait(140)
    sealed(false)
    need(!run.bar && first.guard.position.y > 2.1 && !run.start(), 'trapped in the wreck')
    // The rider can tumble, lose the prize and still stand back up on
    // the moving floor. In particular, don't leave the pose in midair.
    town.reset()
    wait(8)
    spoke()
    board()
    tap('KeyQ')
    wait(445)
    sealed(true)
    tap('KeyF')
    let down = 0, sway = 0, delta = 0, peakOpacity = 0, alpha = g.doll.opacity
    for (let i = 0; i < 624; i++) {
      wait()
      const p = g.ragdoll.position(at).sub(body.translation())
      delta = Math.max(delta, Math.abs(alpha - g.doll.opacity))
      alpha = g.doll.opacity
      peakOpacity = Math.max(peakOpacity, alpha)
      if (!w.on) {
        if (i === 28) paused()
        down++
        const eye = camera.position.clone().sub(body.translation())
        need(Math.abs(eye.x) < 1.17 && Math.abs(eye.z) < .9 && eye.y > 1 && eye.y < 2.07, 'camera outside the car')
      }
      else if (w.recovering) sway = Math.max(sway, Math.abs(p.x))
      need(p.y > -.1 && p.y < 2.4 && Math.abs(p.x) < 1.36 && Math.abs(p.z) < 1.17,
        'lost the cabin after a dive ' + p.toArray().join(','))
    }
    need(down && !wheel.aboard && w.on && w.floor === first.body && bonuses.length === 1 && run.phase === 'ready', 'dive recovery')
    need(peakOpacity === 1 && alpha === 0 && delta <= 8 / hz, 'abrupt fade ' + JSON.stringify({ peakOpacity, alpha, delta }))
    hz = 60
    board()
    tap('KeyQ')
    wait(1944)
    need(run.elapsed > 31 && run.phase === 'rolling', 'missed approach')
    tap('KeyF')
    let visible = 0
    for (let i = 0; i < 90; i++) {
      wait()
      if (w.on || run.phase !== 'opening' || i < 32) continue
      const p = g.ragdoll.position(at).sub(body.translation())
      if (Math.abs(p.z) > 1.16 || p.y > .78) continue
      need(g.doll.opacity > .86 && camera.position.y > start.y + 1.71, 'vanished when the doors opened')
      visible++
    }
    need(visible >= 8 && run.phase === 'ready', 'late dive did not overlap opening ' + visible)
    // Diving through an open door from the ramp must not cut the
    // chase camera straight through the lintel into the corner.
    const dive = outside => {
      g.stroll(new THREE.Vector3(0, .09, start.z - 9), Math.PI, false, () => {})
      wait(24)
      input.press('KeyW')
      for (let i = 0; i < 212 && w.pos.z < start.z - 1.54; i++) wait()
      need(!wheel.inside(w.pos) && camera.position.z < start.z - 4, 'missed ramp')
      tap('KeyF')
      last.copy(camera.position)
      let entered = false, ramp = 0
      for (let i = 0; i < 164; i++) {
        // Some falls leave no standing room beside the bench. Exercise
        // that recovery on the ramp even if this fall ended in the middle.
        if (outside && i === 55) {
          need(!w.on && entered, 'missed the dive into the open car')
          g.state.fling.up(new THREE.Vector3(.157, start.y, start.z - 1.76), 0, true)
        }
        wait()
        if (i === 3) input.release('KeyW')
        ramp = Math.max(ramp, last.distanceTo(camera.position))
        last.copy(camera.position)
        if (!w.on && g.ragdoll.position(at).z > start.z - .35) entered = true
      }
      need(entered && ramp < .31, 'cut from the ramp into the car ' + ramp)
      if (outside) need(w.on && w.floor?.name === 'Boarding ramp' && camera.position.z < start.z - 4, 'lost the ramp')
      return ramp
    }
    const ramp = dive(false), backOut = dive(true)
    return { top, drift, shift, air, peak, forward, across, down, sway, delta, visible, ramp, backOut, bonuses }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
