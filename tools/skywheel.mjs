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
    const board = () => {
      g.stroll(new THREE.Vector3(0, .09, start.z - 9), Math.PI, false, () => {})
      wait(24)
      input.press('KeyW')
      wait(Math.round(3.29 * hz))
      input.release('KeyW')
      wait(15)
      need(w.floor === first.body && wheel.clear() && run.phase === 'ready' && !g.rig.reveal, 'missed button')
    }
    board()
    tap('KeyQ')
    wait(16)
    need(run.phase === 'closing' && first.button.position.z > .83, 'button did not move')
    input.press('KeyS')
    wait(42)
    input.release('KeyS')
    wait(54)
    need(run.phase === 'ready' && !run.angle && !run.bar && w.pos.z < start.z - 1.25, 'pinned by the moving guard')
    board()
    const point = w.pos.clone().sub(start)
    tap('KeyQ')
    let top = 0, shift = 0, drift = 0
    const last = camera.position.clone(), at = new THREE.Vector3()
    let riding = 0
    for (let frame = 0; frame < 2080; frame++) {
      wait()
      if (run.phase === 'rolling') {
        const p = body.translation()
        top = Math.max(top, p.y - start.y)
        drift = Math.max(drift, at.copy(w.pos).sub(p).distanceTo(point))
        shift = Math.max(shift, camera.position.distanceTo(last))
        need(wheel.aboard && w.grounded && w.floor === first.body && drift < .01 && !g.rig.reveal, 'slid off')
        need(run.bar === 1 && Math.abs(first.guard.position.y - .946) < .001, 'unlatched')
        if (run.elapsed > 3) need(Math.cos(g.rig.yaw) > .99, 'facing away from the town')
        riding++
      }
      last.copy(camera.position)
      if (riding && run.phase === 'ready') break
    }
    need(riding > 1800 && top > 26.79 && shift < .1 && run.phase === 'ready', 'did not complete a smooth revolution')
    need(bonuses.join() === '1500' && ['ding', 'roller', 'latch'].every(e => heard.includes(e)), 'no reward or bell')
    input.press('KeyW')
    wait(176)
    input.release('KeyW')
    wait(27)
    need(w.grounded && w.pos.z < start.z - 9 && g.rig.reveal > .98, 'stuck at exit')

    hz = 30
    g.rig.yaw = Math.PI
    input.press('KeyW')
    wait(99)
    input.release('KeyW')
    wait(18)
    need(wheel.clear(), 'returning from exit')
    tap('KeyQ')
    let air = 0
    for (let frame = 0; frame < 1030; frame++) {
      if (frame === 141) tap('Space')
      if (frame === 197) input.press('KeyD')
      if (frame === 253) input.release('KeyD')
      if (frame === 323) input.press('KeyA')
      if (frame === 352) input.release('KeyA')
      if (frame === 382) input.press('KeyW')
      if (frame === 572) input.release('KeyW')
      wait()
      if (run.phase !== 'rolling') continue
      if (!w.grounded) air++
      need(wheel.aboard && wheel.inside(w.pos) && w.pos.y > body.translation().y + .84 &&
        Math.abs(body.translation().x - w.pos.x) < 1 && w.pos.z > start.z - .78, 'through the guard')
    }
    need(air && air < 36 && bonuses.length === 1 && run.phase === 'ready', 'repeat or jump')

    board()
    tap('KeyQ')
    wait(11)
    need(run.phase === 'closing', 'third boarding')
    town.reset()
    wait()
    need(run.phase === 'ready' && !run.bar && first.guard.position.y > 2.1, 'stuck bar after reset')
    board()
    tap('KeyQ')
    wait(326)
    need(run.phase === 'rolling' && w.pos.y > 14, 'missed high point')
    cars[7].body.loosen()
    wait(717)
    need(wheel.crashed && run.phase === 'halted' && w.grounded && w.floor === first.body &&
      w.pos.y < 1.63 && !run.bar && bonuses.length === 1, 'failed to unload after damage')
    town.reset()
    wait(5)
    need(!wheel.crashed && cars.every(c => c.body.state === 'home' && at.copy(c.body.body.translation()).distanceTo(c.body.home.p) < .001), 'car off spindle')
    return { top, drift, shift, air, bonuses }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
