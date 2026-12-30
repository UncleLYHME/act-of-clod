// Walk in from the plaza. The controller may report a landing before
// it has any computed collisions, so exercise real inputs and physics.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 768, height: 432 })
try {
  const report = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, THREE, input } = clod
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const wait = n => step(n, 1 / 60, false), w = g.walker
    wait(6)
    const start = (x, y, z, heading = 0) => {
      g.stroll(new THREE.Vector3(x, y, z), heading, false, () => {})
      wait(18)
    }
    const check = (ok, message) => {
      if (!ok) throw new Error(message + ' at ' + JSON.stringify({ p: w.pos, v: w.vel, under: w.floor?.name }))
    }
    const n = .35
    // A jumper used to land right in front of the chase camera when
    // descending. Leave room along the steps and the town's north axis.
    const jumpers = g.town.life.regulars.bouncers
    check(jumpers.length === 3, 'Empty castle')
    for (const { post } of jumpers) {
      const dx = post.x - 22, dz = post.z + 85.5
      const across = Math.abs(dx * Math.cos(n) + dz * Math.sin(n))
      check(across > 1.75 && across < 2.57 && (dz <= 0 || Math.abs(dx) > 1.75), 'Crowded jump lane')
    }
    start(22 - Math.sin(n) * 8, .36, -85.5 + Math.cos(n) * 8, n)
    input.press('KeyW')
    wait(120)
    input.release('KeyW')
    wait(15)
    check(w.grounded && w.floor?.name === 'Bouncy castle' && w.pos.y > 1.95 && w.pos.y < 2.1, 'Could not walk up the steps')

    const play = g.sound.play.bind(g.sound)
    let heard = 0
    g.sound.play = (sound, o) => {
      if (sound === 'boing' && o?.at?.distanceTo?.(w.pos) < 1.3 && o?.k > .3) heard++
      play(sound, o)
    }
    const jump = (hold, seconds) => {
      const y = w.pos.y, peaks = []
      let highest = 0, last = 0
      heard = 0
      input.press('Space')
      if (!hold) input.release('Space')
      for (let i = 0; i < seconds * 60; i++) {
        wait(1)
        check(w.on, 'Ragdolled on a spring')
        if (w.vel.y >= 0) highest = Math.max(highest, w.pos.y - y)
        if (last >= 0 && w.vel.y < 0 && highest > .16) {
          peaks.push(+highest.toFixed(2))
          highest = 0
        }
        last = w.vel.y
      }
      input.release('Space')
      check(heard >= 2 && peaks.length >= 3, 'Missing boing or rebound ' + JSON.stringify({ heard, peaks }))
      check(peaks[1] > peaks[0] + .75 && Math.max(...peaks) < 3.6, 'Wrong height ' + peaks)
      if (hold) check(peaks.slice(1).every(p => p > 2.32), 'Did not sustain the jump')
      else check(w.grounded && peaks.slice(2).every((v, i) => v < peaks[i + 1] * .75), 'Did not settle ' + peaks)
      return peaks
    }
    check(!g.state.fling.marks.has('castle'), 'Stair gave a bounce stamp')
    const taps = jump(false, 7)
    check(g.state.fling.marks.has('castle'), 'Missed the castle landing')
    // Tap just before the second landing, then at the bottom of the
    // third compression. Either should drive the following bounce.
    const tap = () => { input.press('Space'); input.release('Space') }
    const until = predicate => {
      for (let i = 0; i < 120; i++) { wait(1); if (predicate()) return }
      check(false, 'Missed the next takeoff')
    }
    tap()
    until(() => w.vel.y > 8)
    until(() => w.vel.y < -7 && w.pos.y < 2.61)
    tap()
    until(() => w.vel.y > 0)
    const early = w.vel.y
    check(early > 8.8, 'Lost the early tap')
    until(() => w.bounce.bend > .49)
    tap()
    until(() => w.vel.y > 0)
    check(w.vel.y > 9, 'Lost the compression tap')
    wait(400)
    const held = jump(true, 6)
    input.press('KeyS')
    wait(135)
    input.release('KeyS')
    wait(95)
    check(w.on && w.grounded && w.pos.y < 1.2 && w.pos.z > -79, 'Trapped on the castle')
    start(-29.5, 1.12, 31)
    check(!g.state.fling.marks.has('trampoline'), 'Standing counted as a jump')
    const garden = jump(false, 8)
    check(g.state.fling.marks.has('trampoline'), 'No garden landing')
    check(garden[1] > taps[1], 'Garden mat should be livelier')
    input.press('Space')
    wait(61)
    check(w.vel.y > 0 && g.state.fling.foot.canFlip && !w.flips.active, 'Holding jump should bounce without flipping')
    input.release('Space')
    input.press('Space')
    wait(23)
    const { head, pelvis } = g.ragdoll.limbs
    check(head.body.translation().y < pelvis.body.translation().y, 'Second tap on a bounce should turn them over')
    let down = false
    for (let i = 0; i < 85 && w.on; i++) {
      wait(1)
      down ||= w.vel.y < -3
      if (down && w.vel.y > 0) break
    }
    input.release('Space')
    check(w.on && down && w.vel.y > 0 && !w.flips.active, 'Should still bounce after flipping')
    // Find actual furnished rooms with a free spot on the mattress.
    const indoors = {}
    for (const name of ['Indoor trampoline, low ceiling', 'Unmade bed', 'Waterbed, full']) {
      for (const t of g.physics.things) {
        if (t.name !== name || t.displaced) continue
        const at = t.home.p.clone()
        at.y += t.spec.shapes[0].half[1] + .04
        const spot = w.find(at)
        if (!spot || spot.distanceTo(at) > .1) continue
        start(at.x, at.y, at.z)
        if (w.floor !== t) continue
        input.press('Space'); input.release('Space')
        const startY = w.pos.y
        let bounces = 0, was = false, maximum = 0
        for (let i = 0; i < 195; i++) {
          wait(1)
          if (w.vel.y > 0 && !was) bounces++
          was = w.vel.y > 0
          maximum = Math.max(maximum, w.pos.y - startY)
        }
        if (bounces >= 2 && w.on) { indoors[name] = { bounces, maximum }; break }
      }
      check(indoors[name], 'No rebound on ' + name)
    }
    g.sound.play = play
    return { taps, held, garden, indoors }
  })
  console.log(report)
  assert.deepEqual(errors, [])
} finally { await browser.close() }
