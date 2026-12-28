// Hit both starters with a real palm. Check each newly cut stem against
// the moving deck, then reset even if the motor is still turning.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 842, height: 486 })
try {
  const cuts = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const { town } = g, { gardens, meadow } = town
    const plants = meadow.plots.flatMap(p => p.plants)
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = () => { input.press('KeyQ'); input.release('KeyQ') }
    const cuts = [], starts = [], play = g.sound.play.bind(g.sound)
    const need = (ok, what) => { if (!ok) throw Error(what + ' ' + JSON.stringify([starts, cuts, g.walker.pos])) }
    g.sound.play = (name, cue) => {
      if (name === 'putter') starts.push(cue.at.x)
      play(name, cue)
    }
    for (const m of gardens.mowers.filter(m => m.forwardDrive)) {
      wait(7)
      const t = m.mower, { x, z } = t.home.p
      g.stroll(new T.Vector3(x, .06, z + 1.55), 0, false, () => {})
      wait(38)
      const row = plants.filter(p => Math.abs(p.x - x) < 4 && Math.abs(p.z - z) < 6)
      const before = row.filter(p => p.cut)
      need(!before.length && !m.rev && !m.starter.rotation.y, 'mowed before contact')
      const n = starts.length
      tap()
      const mown = new Set()
      let roll = 0
      for (let i = 0; i < 116; i++) {
        const at = t.body.translation()
        wait()
        if (i < 8) need(!m.rev && n === starts.length, 'early ignition')
        for (const p of row) {
          if (!p.cut || mown.has(p)) continue
          need(Math.hypot(at.x - p.x, at.z - p.z) < .349, 'outside the cutting deck')
          mown.add(p)
        }
        roll = Math.max(roll, Math.abs(m.wheels[0].rotation.x))
      }
      const run = z - t.body.translation().z
      cuts.push([x, run, mown.size, roll])
      need(!m.rev && !t.knocked && n + 1 === starts.length && run > 1.35 && run < 2.1 && roll > 9 && mown.size > 3, 'missed the strip')
      g.stroll(new T.Vector3(x, .06, z - run + 1.55), 0, false, () => {})
      wait(24)
      tap()
      wait(26)
      need(m.rev > .5, 'no second start')
      g.play('roam')
      need(!m.rev && !plants.some(p => p.cut) && !m.wheels[0].rotation.x, 'still mowing after reset')
      const from = t.body.translation()
      wait(23)
      const shift = t.body.translation().z - from.z
      // A loose body settles onto the turf. The tyre follows that
      // sub-centimetre motion, never the previous run's revolutions.
      need(!m.rev && !t.displaced && !plants.some(p => p.cut) && Math.abs(shift) < .01 &&
        Math.abs(m.wheels[0].rotation.x * .129 - shift) < .002, 'rolling after reset')
    }
    return cuts
  })
  assert.deepEqual(errors, [])
  assert.equal(cuts.length, 2)
  console.log('Cut strips', cuts)
} finally { await browser.close() }
