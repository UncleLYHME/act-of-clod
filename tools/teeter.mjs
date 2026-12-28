// Reach the seat from the painted pair of feet. Follow the actual
// player, duck, net, return and score through the whole cycle.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { COURT } from '../src/world/park/balance.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 960, height: 540 })
try {
  const result = await page.evaluate(({ x, z, seat, tilt, goal, rim, axle }) => {
    bot.clean()
    const { game: g, input, step, camera, THREE: T } = clod
    const park = g.town.playground, { beam, toy, swing } = park, w = g.walker
    const { events } = park.s, reward = events.reward, pay = [], sounds = []
    events.reward = (label, amount) => { if (label === 'Slam duck') pay.push(amount); reward(label, amount) }
    const audio = g.sound.play.bind(g.sound)
    g.sound.play = (cue, opt) => { if (['quack', 'twang', 'roar', 'roller', 'clatter'].includes(cue)) sounds.push(cue); audio(cue, opt) }
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key) }
    const at = (dx, dz, yaw = 0, y = .016) => {
      g.stroll(new T.Vector3(x + dx, y, z + dz), yaw, false, () => {})
      wait(hz)
    }
    const need = (ok, problem) => {
      if (!ok) throw new Error(problem + ' ' + JSON.stringify({ hz, who: w.pos, floor: w.underfoot?.name,
        angle: swing.angle, score: park.count, pay, toy: toy.body.translation(), state: toy.state,
        shot: park.elapsed, back: park.returnTime, sounds }))
    }
    const issues = new Set()
    const round = (forward, made, bank = false) => {
      const score = park.count
      let high = 0, touched = false, ripple = 0, down = false, peak = 0, error = 0, bounce = false, went = false
      let close = 0, reload = 0, lastZ = 0, launched = false, snapped = 0
      sounds.length = 0
      if (forward) input.press('KeyW')
      tap('Space')
      for (let i = 0; i <= 5.08 * hz; i++) {
        if (forward && i === Math.round(.76 * hz)) input.release('KeyW')
        wait()
        high = Math.max(high, w.pos.y)
        const p = toy.spec.object.position
        peak = Math.max(peak, p.y)
        if (w.underfoot === beam) {
          if (touched && w.pos.z - z < 2.877) {
            const surface = axle + .11 / Math.cos(swing.angle) - Math.tan(swing.angle) * (w.pos.z - z)
            error = Math.max(error, Math.abs(w.pos.y - .88 - surface))
          }
          touched = true
          down ||= swing.angle >= tilt - .018
        } else if (touched) close++
        if (park.sent) {
          need(touched, 'launched before landing')
          if (toy.state === 'loose') {
            launched = true
            camera.updateMatrixWorld()
            if (made) {
              const shot = p.clone().project(camera)
              need(Math.abs(shot.x) < .98 && Math.abs(shot.y) < .98, 'shot off screen')
            }
            if (p.z < z - goal - .415) went = true
            if (went && p.z > z - goal - .344) bounce = true
          }
        }
        const { net } = park.hoop
        ripple = Math.max(ripple, Math.abs(net.scale.y - 1))
        net.parent.updateMatrixWorld()
        if (Math.abs(new T.Vector3().setFromMatrixScale(net.matrixWorld).y - net.scale.y) > .0001)
          issues.add('net rendered at a stale scale')
        if (park.returnTime >= 0) {
          if (reload && park.returnTime > .214) snapped = Math.max(snapped, lastZ - p.z)
          lastZ = p.z
          reload++
        }
        if (reload && toy.state === 'home') break
      }
      need(high > 2.05 && launched && down && !close && error < .056, 'failed to ride the moving seat ' + [high, close, error])
      need(reload >= hz && snapped < .02 && toy.state === 'home', 'return failed or skipped backwards ' + [reload, snapped])
      need(park.count === score + Number(made) && (made ? ripple > .09 && peak > rim : ripple === 0), 'incorrect score or net')
      if (bank && !sounds.includes('clatter')) issues.add('silent backboard')
      need(!bank || bounce, 'strong shot never banked')
      need(sounds.includes('twang') && sounds.includes('quack') && sounds.includes('roller') && (!made || sounds.includes('roar')), 'missing cue')
      need(toy.spec.object.position.distanceTo(park.socket) < .004, 'not in cup')
      return { hz, made, peak: +peak.toFixed(2), bank: bounce, mm: +(error * 1000).toFixed(1) }
    }
    wait(8)
    const runs = []
    for (hz of [30, 60, 120]) {
      g.town.reset()
      at(0, 4.888)
      runs.push(round(true, true))
      need(w.underfoot === beam && Math.abs(w.pos.z - z - seat) < .14, 'jump missed the seat')
      w.spring = 1.16
      runs.push(round(false, true, true))
    }
    need(pay.join() === '2000,2000,2000', 'paid twice for repeat shots')
    g.town.reset()
    hz = 60
    at(0, 2.916, 0, .78)
    runs.push(round(false, false))
    need(pay.length === 3, 'paid for a miss')

    // Q on the loaded duck. No shot is armed, a fresh one comes
    // back down the rail and there is no charge for hitting the rim.
    g.town.reset()
    at(.932, -seat, -Math.PI / 2)
    tap('KeyQ')
    wait(18)
    need(toy.state === 'loose' && !park.sent, 'hand did not dislodge the duck')
    wait(4 * hz)
    need(!park.count && toy.state === 'home' && pay.length === 3, 'loose duck scored or failed to return')

    // A player on the empty cup is never replaced by the return.
    at(0, seat, 0, .78)
    tap('Space')
    wait(64)
    need(park.sent && toy.state === 'loose', 'interruption setup')
    at(0, -seat, Math.PI, 1.34)
    wait(hz * 2)
    need(w.underfoot === beam && swing.angle < -.14 && park.returnTime > .88 && toy.state === 'gone', 'duck reappeared under the player')
    input.press('KeyA')
    wait(55)
    input.release('KeyA')
    wait(65)
    need(toy.state === 'home' && park.returnTime < 0, 'cup stayed blocked after departure')
    at(0, seat, 0, .79)
    tap('Space')
    wait(64)
    g.town.reset()
    need(!park.count && !park.sent && park.returnTime === -1 && toy.state === 'home' &&
      !swing.angle && toy.spec.object.position.distanceTo(toy.home.p) < .001, 'reset during shot')
    // From this far away the blast reaches the steel beam but
    // the lighter duck is outside the radius for contents.
    at(0, 9)
    g.state.fling.explode(new T.Vector3(x, axle, z - 7), .34)
    wait(28)
    need(beam.state === 'loose', 'blast missed the beam')
    if (toy.state !== 'loose') issues.add('duck hanging over the missing seat')
    wait(hz * 4)
    if (toy.state !== 'loose' || park.hint(beam.home.p)) issues.add('still playing without a beam')
    g.town.reset()
    wait(3)
    need(beam.state === 'home' && toy.state === 'home' && !park.count, 'reset after explosion')
    at(0, seat, 0, .79)
    tap('Space')
    wait(142)
    need(park.returnTime > 0 && toy.state === 'gone', 'chute setup')
    const spot = toy.spec.object.position.clone()
    g.state.fling.explode(new T.Vector3(x + 7, axle, z), .34)
    wait(6)
    need(beam.state === 'loose' && toy.state === 'loose' && park.returnTime < 0 &&
      toy.spec.object.position.distanceTo(spot) < 1, 'lost toy in chute after explosion')
    g.town.reset()
    need(!issues.size, [...issues].join(', '))
    return runs
  }, COURT)
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
