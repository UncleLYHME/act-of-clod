// Read the same transforms as the rendered impressions after real steps.
import assert from 'node:assert/strict'
import { TREAD } from '../src/audio/tread.ts'
import { PRINT } from '../src/world/impressions.ts'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 876, height: 518 })
try {
  const result = await page.evaluate(({ t, print }) => {
    bot.clean()
    const { game: g, input, step, THREE: T } = clod
    const { footprints: trail, spout } = g.town, { mesh } = trail.trail
    const wait = n => step(n, 1 / 60, false)
    const notes = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (name, o) => {
      if (name === 'step') notes.push([o.step, o.at.x, o.at.z])
      play(name, o)
    }
    function start(weather, x, y, z, yaw) {
      g.setting({ weather, time: 'day' })
      g.play('roam')
      wait(8)
      spout.time.value = 2
      g.stroll(new T.Vector3(x, y, z), yaw, false, () => {})
      wait(43)
      notes.length = 0
      need(!mesh.count && !mesh.visible, 'prints survived restart')
    }
    function walk(count, jump = 0) {
      input.press('KeyW')
      if (jump) {
        wait(jump)
        input.press('Space')
        input.release('Space')
      }
      wait(count - jump)
      input.release('KeyW')
      wait(12)
      return Array.from({ length: mesh.count }, (_, i) => {
        const m = new T.Matrix4()
        mesh.getMatrixAt(i, m)
        const e = m.elements
        return { x: e[12], y: e[13], z: e[14], along: e[5], strength: e[9], snow: e[10] }
      })
    }
    function need(ok, why) {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ count: mesh.count, notes, p: g.walker.pos }))
    }
    start('clear', 0, .08, 24.3, 0)
    need(!walk(93).length && notes.length > 4, 'dry road marked')
    start('snow', 0, .08, 24.3, 0)
    const snow = walk(112)
    need(snow.length >= 6 && notes.length === snow.length, 'missing snowprints')
    snow.forEach((mark, i) => {
      const [surface, x, z] = notes[i]
      need(surface === t.snow && mark.snow === 1 && Math.hypot(mark.x - x, mark.z - z) < .052, 'sliding trail')
      if (i) need(mark.strength * snow[i - 1].strength < 0, 'wrong foot')
    })
    start('clear', -1.27, .91, -59.15, Math.PI)
    const fountain = walk(105, 11)
    need(fountain.length >= 4 && notes.some(([sound]) => sound === t.pool), 'no prints after jump')
    const [l, r] = fountain
    need(l.strength > 0 && r.strength < 0 && Math.abs(l.z - r.z) < .001 && Math.abs(l.x - r.x) > .21, 'single foot landing')
    need(fountain.every(p => p.y > .18 && p.z > -57.9), 'print under water')
    need(fountain.slice(2).every(p => Math.abs(p.strength) < l.strength), 'wet marks never lighten')
    wait(700)
    need(!mesh.visible && !mesh.count, 'prints did not clear')
    start('clear', 34, .09, -166.1, Math.PI)
    const slip = walk(224)
    need(slip.some(p => p.along > .23) && slip.some(p => p.along < -.38), 'marks missed a slope')
    need(slip.every(p => p.z > -160 || p.y > .68), 'underwater footprints')
    const sets = {}, rolls = []
    for (const [id, feet] of [['dusty', 'springs'], ['nana', 'slippers'], ['unit', 'flippers']]) {
      bot.seat(id, { feet })
      start('snow', 0, .08, 24.3, 0)
      const list = walk(112)
      need(list.length >= 5 && list.every(m => m.snow === 2 * print[feet] + 1), 'wrong sole on ' + feet)
      sets[feet] = list.length
    }
    bot.seat('gary', { feet: 'skates' })
    for (const hz of [30, 60, 120]) {
      start('snow', 0, .08, 24.3, 0)
      const w = g.walker
      let distance = 0, traces = 0, airborne = 0
      input.press('KeyW')
      for (let frame = 0; frame < 2.8 * hz; frame++) {
        if (frame === 2 * hz) { input.press('Space'); input.release('Space') }
        const n = mesh.count
        step(1, 1 / hz, false)
        if (!w.grounded) {
          airborne++
          need(mesh.count === n, 'skates drew through jump')
        }
        for (let j = n; j < mesh.count; ++j) {
          const m = new T.Matrix4()
          mesh.getMatrixAt(j, m)
          const a = m.elements
          if (a[10] === 2 * print.skates + 1) continue
          need(a[10] === 2 * print.roll + 1, 'shoe print under wheels')
          const { wheel, pressure } = g.doll.soles.pair[a[9] > 0 ? 0 : 1]
          const tip = new T.Vector3(0, .21, 0).applyMatrix4(m)
          need(pressure >= .34 && Math.hypot(tip.x - wheel.at.x, tip.z - wheel.at.z) < .001, 'disconnected track')
          distance += .42 * Math.hypot(a[4], a[6])
          traces++
        }
      }
      input.release('KeyW')
      need(traces > 15 && distance > 4.7 && airborne > .47 * hz, 'missing tracks ' + JSON.stringify({ traces, distance, airborne }))
      rolls.push({ hz, traces, metres: +distance.toFixed(2) })
    }
    return { snow: snow.length, pair: [l.strength, r.strength], spill: fountain.length, slip: slip.length, sets, rolls }
  }, { t: TREAD, print: PRINT })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
