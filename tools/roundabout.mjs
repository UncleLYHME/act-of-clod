// Walk onto the physical bevel, pump the clutch twice and release
// over the painted line. Follow feet, palm and camera throughout.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { DISC } from '../src/world/park/spin.ts'

const phone = process.argv.includes('phone')
const { page, browser, errors } = await open('?manual&q=low&blank',
  phone ? { width: 360, height: 812 } : { width: 960, height: 540 })
try {
  const result = await page.evaluate(({ x, z, radius, deck, boss, line, lip }) => {
    bot.clean()
    const { game: g, step, input, THREE: T, camera } = clod
    const { town, walker: w } = g, d = town.playground.whirl, { spin, disc, parts } = d
    const { events } = d.s, pay = events.reward, sound = g.sound.play.bind(g.sound)
    const awards = [], heard = []
    events.reward = (name, k) => { if (name === 'Flying colours') awards.push(k); pay(name, k) }
    g.sound.play = (cue, arg) => { heard.push(cue); sound(cue, arg) }
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    let hz = 60
    const p = w.pos, radiusOf = p => Math.hypot(p.x - x, p.z - z)
    const wait = (frames = 1) => step(frames, 1 / hz, false)
    const tap = key => { input.press(key); input.release(key) }
    const need = (ok, problem) => {
      if (!ok) throw new Error(problem + ' ' + JSON.stringify({ hz, p, floor: w.underfoot?.name,
        vel: w.vel, angle: spin.angle, rate: spin.rate, ready: parts.ready.visible, awards, heard: heard.slice(-14) }))
    }
    const at = (a, r, offset = 0, y = .06) => {
      const s = Math.sin(a), c = Math.cos(a)
      town.reset()
      wait(3)
      g.stroll(new T.Vector3(x - s * r + c * offset, y, z + c * r + s * offset), a, false, () => {})
      wait(Math.round(hz * .56))
      w.spring = .85
      heard.length = 0
    }
    const inFrame = () => {
      camera.updateMatrixWorld()
      for (const h of [-.88, .95]) {
        const v = p.clone().setY(p.y + h).project(camera)
        need(Math.abs(v.x) < .94 && Math.abs(v.y) < .96 && Math.abs(v.z) <= 1, 'rider out of frame ' + v.toArray())
      }
    }
    const sole = new T.Vector3()
    const shoes = () => {
      for (const key of ['shinL', 'shinR']) {
        const shoe = g.doll.feet[key]
        shoe.updateWorldMatrix(true, false)
        for (const toe of [-.107, .02, .107, .207]) {
          sole.set(0, -.071, toe).applyMatrix4(shoe.matrixWorld)
          const r = radiusOf(sole)
          if (r < 1.4 || r > radius) continue
          const height = deck - Math.max(0, r - radius + lip)
          need(sole.y > height - .022, 'shoe clipped the deck ' + [r, height, sole.y])
        }
      }
    }
    const windUp = () => {
      const eye = camera.position.clone(), start = spin.angle
      const rx = p.x - x, rz = p.z - z
      let slip = 0, shift = 0, reach = 0
      for (const delay of [.6, .46]) {
        let palm = 2, push = 0
        tap('KeyQ')
        for (let i = 0; i < Math.round(hz * delay); i++) {
          wait()
          inFrame()
          const a = spin.angle - start, c = Math.cos(a), s = Math.sin(a)
          const error = Math.hypot(p.x - x - c * rx - s * rz, p.z - z - c * rz + s * rx)
          slip = Math.max(slip, error)
          shift = Math.max(shift, camera.position.distanceTo(eye))
          eye.copy(camera.position)
          const hand = g.ragdoll.hand('L', new T.Vector3())
          if (radiusOf(hand) < boss) palm = Math.min(palm, Math.abs(hand.y - parts.handle.position.y - .12))
          push = Math.max(push, 1.31 - parts.handle.position.y)
          need(w.underfoot === disc && Math.abs(p.y - .88 - deck) < .003, 'lost the plate')
        }
        reach = Math.max(reach, palm)
        need(push >= .052 && palm < .045, 'missed the pump ' + [palm, push])
      }
      need(slip < .002 && shift < .05, 'slip or camera hitch ' + [slip, shift])
      need(parts.ready.visible && Math.abs(spin.rate) > 4 && heard.includes('coin'), 'no green light')
      return [slip, shift, reach]
    }
    const leap = () => {
      const tangent = spin.rate * radiusOf(p)
      tap('Space')
      wait()
      const inherited = ((p.z - z) * w.vel.x - (p.x - x) * w.vel.z) / radiusOf(p)
      need(!w.grounded && d.inAir && Math.abs(inherited - tangent) < .36, 'bad release ' + [inherited, tangent])
      let peak = 0
      for (let i = 0; i < 1.72 * hz && !w.grounded; ++i) {
        wait()
        inFrame()
        peak = Math.max(p.y, peak)
      }
      wait()
      need(w.grounded && peak > 2.3 && radiusOf(p) > line && d.cheers > 0 && !d.inAir &&
        heard.includes('roar') && heard.includes('roller'), 'short jump or silent prize')
      return radiusOf(p)
    }
    wait(9)
    const runs = []
    for (const [rate, a, offset, sprint] of [
      [30, 0, 0], [60, Math.PI / 2, 0], [120, Math.PI, 0], [60, -Math.PI / 2, 0],
      [120, 0, .386], [120, 0, -.395], [120, 0, 0, true],
    ]) {
      hz = rate
      g.rig.calm = a < 0
      at(a, 5.14, offset)
      input.press('KeyW')
      if (sprint) input.press('ShiftLeft')
      let boarded = false
      for (let i = 0; i < Math.round(hz * (sprint ? .801 : 1.34)); ++i) {
        wait()
        shoes()
        boarded ||= w.underfoot === disc
        if (boarded) need(w.underfoot === disc, 'lost footing while boarding')
        if (radiusOf(p) < radius - .19) need(Math.abs(p.y - .88 - deck) < .003, 'foot through deck')
      }
      input.release('KeyW')
      input.release('ShiftLeft')
      wait(Math.round(hz * .22))
      need(boarded && radiusOf(p) < boss + .39, 'blocked by the bevel')
      const metrics = windUp(), range = leap()
      runs.push([hz, ...metrics, range].map(f => +f.toFixed(5)))
      need(awards.length === runs.length && awards.at(-1) === 1750, 'wrong payout')
    }
    // Another landing in the same outing can earn applause, but not money.
    w.start(new T.Vector3(x + Math.sin(spin.angle) * 1.19, deck, z + Math.cos(spin.angle) * 1.19), spin.angle + Math.PI, false)
    wait(hz * 1.72 | 0)
    need(d.cheers <= 0, 'previous result hung')
    tap('KeyQ')
    wait(53)
    need(parts.ready.visible, 'no repeat light')
    leap()
    need(awards.length === runs.length, 'paid twice')
    // The same sidestep at rest, with the spin and against it.
    hz = 120
    for (const key of ['KeyA', 'KeyD']) {
      let normal
      for (const rate of [0, 3.6, -3.6]) {
        at(0, 1.849, 0, deck)
        spin.rate = rate
        const start = w.stride.phase
        input.press(key)
        wait(6)
        input.release(key)
        const phase = w.stride.phase - start
        normal ??= phase
        need(w.underfoot === disc && normal > .5 && Math.abs(phase - normal) < .085, 'spinning feet ' + [phase, normal])
      }
    }
    at(0, 1.849, 0, deck)
    spin.rate = 2.5
    wait()
    const rate = spin.rate, limb = g.ragdoll.limbs.thighR.body.translation()
    const riding = new T.Vector3((limb.z - z) * rate, 0, (x - limb.x) * rate)
    g.state.fling.foot.then.crash('thighR', disc, .16, riding)
    wait(12)
    need(spin.rate < rate && spin.rate > rate - .11, 'passenger added energy')
    at(0, 1.849, 0, deck)
    spin.rate = 2.25
    w.start(new T.Vector3(x, deck, z + 1.849), w.yaw, true)
    const hip = w.lying.get('pelvis'), from = hip.p.clone().sub(disc.home.p)
    wait(18)
    from.applyAxisAngle(new T.Vector3(0, 1, 0), spin.angle).add(disc.home.p)
    need(w.recovering && hip.p.distanceTo(from) < .002, 'recovery slid across the deck')
    hz = 60
    at(0, 1.23, 0, deck)
    input.press('KeyS')
    for (let i = 0; i < hz; i++) { wait(); shoes() }
    input.release('KeyS')
    need(w.grounded && w.underfoot !== disc && radiusOf(p) > 4 && !d.inAir, 'walk off blocked')
    at(-Math.PI / 4, 2.59)
    tap('KeyQ')
    wait(31)
    need(w.underfoot !== disc && Math.abs(spin.rate) > .6 && !parts.ready.visible && heard.includes('latch'), 'stationary handrail')

    at(0, 1.23, 0, deck)
    // This trial starts on the hub. Allow the same camera pullback
    // as the 1.34 second walk from the painted entry in the others.
    wait(Math.round(1.34 * hz))
    windUp()
    input.look(.34 / (.0022 * input.sensitivity), 0)
    wait(4)
    need(Math.abs(g.rig.yaw) > .2, 'manual look blocked')
    tap('KeyF')
    wait(8)
    need(!g.state.fling.foot, 'dive blocked')
    wait(420)
    need(g.state.fling.foot && w.grounded && !d.inAir && awards.length === runs.length, 'bad dive recovery')

    at(0, 8.65)
    spin.pump()
    wait(26)
    g.state.fling.explode(new T.Vector3(x + 1, .85, z), .61)
    wait(16)
    need(disc.state === 'loose' && !d.carrier(disc.home.p) && !d.hint(disc.home.p) && !parts.ready.visible, 'detached deck still working')
    town.reset()
    wait(4)
    need(disc.state === 'home' && !spin.rate && !spin.angle && !parts.ready.visible && !d.inAir && !d.cheers, 'stale after reset')
    return runs
  }, DISC)
  assert.deepEqual(errors, [])
  console.log('PASS', phone ? 'portrait' : 'landscape', 'Hz, slip, camera step, palm gap, landing in metres', result)
} finally { await browser.close() }
