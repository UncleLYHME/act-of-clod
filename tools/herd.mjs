// The physical head and visible one follow each other through a full
// grazing cycle. A palm, not proximity, starts the two bell strikes.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 820, height: 464 })
try {
  const result = await page.evaluate(() => {
    const { game: g, input, step, THREE } = clod
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const { herd: { cows }, meadow } = g.town
    const { model, body } = cows[0], { root, eyes, head, mouthful, clapper } = model
    const here = (x, z) => new THREE.Vector3(x, -.926, z).applyQuaternion(body.home.q).add(body.home.p)
    const stroll = (x, z) => g.stroll(here(x, z), -body.spec.ry, false, () => {})
    const need = (ok, why) => { if (!ok) throw Error(why + ' ' + JSON.stringify([age, g.walker.pos, body.state, calls])) }
    let age = 0
    const calls = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (name, cue) => {
      if ((name === 'cowbell' || name === 'moo') && root.position.distanceTo(cue.at) < .25) {
        calls.push([name, age, cue.k, clapper.rotation.z])
      }
      play(name, cue)
    }
    const sample = (n, hz = 60) => {
      for (let i = 0; i < n; i++) { age++; step(1, 1 / hz, false) }
    }
    const nose = new THREE.Vector3(), last = nose.clone()
    const track = (reach = .002) => {
      root.updateMatrixWorld(true)
      const p = nose.set(0, -.014, .157).applyMatrix4(head.matrixWorld)
      need(p.distanceTo(body.colliders[4].translation()) < reach, 'head detached')
      nose.set(0, -.081, .456).applyMatrix4(head.matrixWorld)
      const movement = nose.distanceTo(last)
      last.copy(nose)
      return movement
    }
    stroll(7, 2)
    let high = 0, low = Infinity, blinks = 0, grazed = 0
    for (let i = 0; i < 660; i++) {
      sample(1)
      track(.114)
      high = Math.max(high, nose.y)
      low = Math.min(low, nose.y)
      if (eyes.scale.y < .17) blinks++
      if (nose.y < .21 && mouthful.visible) grazed++
    }
    need(!calls.length && !meadow.clippings && cows.every(c => !c.body.moving && !c.body.knocked), 'grazing counted as damage')
    need(low < .18 && low > .1 && high > 1.12 && blinks && grazed, 'missed mouthful or blink')
    stroll(.81, 1.43)
    const walker = g.walker, upright = { x: 0, y: 0, z: 0, w: 1 }
    for (let i = 0; i < 90; ++i) {
      sample(1)
      const contact = body.colliders[4].contactShape(walker.shape, walker.pos, upright, .02)
      need(!contact || contact.distance >= 0, 'turned through a visitor')
    }
    stroll(1.7, 2.8)
    sample(62)
    track()
    need(cows[0].yaw > .47 && nose.set(0,0,0).applyMatrix4(head.matrixWorld).y > 1.18, 'ignored approach')
    // A brush with a heavy limb can lift the hooves without scoring
    // a knock. Let her settle and graze before the first proper impact.
    const limb = g.ragdoll.limbs.chest
    const graze = () => body.state === 'home' && mouthful.visible && !body.knocked
    stroll(7, 2)
    limb.before.set(.92, 0, 0)
    g.state.fling.hit({ kind: 'limb', limb }, { kind: 'thing', thing: body }, .92)
    need(body.state === 'loose' && !body.knocked, 'not a light nudge')
    for (let i = 0; i < 565 && !graze(); ++i) sample(1)
    need(graze() && !calls.length, 'a nudge ended grazing')
    const speeds = []
    for (const hz of [30, 60, 120]) {
      if (speeds.length) g.play('roam')
      sample(7, hz)
      stroll(0, 2.18)
      sample(hz * 1.5, hz)
      need(!body.knocked && body.state === 'home', 'did not recover')
      calls.length = 0
      track()
      input.press('KeyQ')
      input.release('KeyQ')
      let peak = 0, loose = false
      for (let i = 0; i < hz * 2; ++i) {
        sample(1, hz)
        loose ||= body.moving
        peak = Math.max(peak, track() * hz)
      }
      need(loose && body.knocked && !body.moving && body.state === 'home', 'did not shake and settle')
      need(peak < 3.1, 'snapped up in a single frame')
      need(calls[0]?.[0] === 'moo' && calls.filter(c => c[0] === 'moo').length === 1, 'missed impact')
      const taps = calls.filter(c => c[0] === 'cowbell')
      need(taps.length >= 2 && taps[0][1] > calls[0][1] && taps[0][2] > taps[1][2] &&
        taps[0][3] * taps[1][3] < 0 && taps.every(c => Math.abs(c[3]) > .34), 'clapper missed rim')
      speeds.push(peak)
      // Face the hind legs. The second startle comes from contact,
      // even though the first knock has already been counted.
      const rear = new THREE.Vector3(0, -.926, -1.49).applyQuaternion(body.home.q).add(body.body.translation())
      g.stroll(rear, Math.PI - body.spec.ry, false, () => {})
      sample(hz / 2, hz)
      calls.length = 0
      input.press('KeyX')
      input.release('KeyX')
      sample(hz, hz)
      need(body.knocked && calls.some(c => c[0] === 'moo') && calls.some(c => c[0] === 'cowbell'), 'no reaction to a second hit')
    }
    g.play('roam')
    sample(12)
    need(cows.every(c => !c.body.displaced && !c.surprise && !c.mouth), 'stale reaction')
    return { cows: cows.length, low, high, grazed, speeds }
  })
  assert.deepEqual(errors, [])
  console.log('Herd', result)
} finally { await browser.close() }
