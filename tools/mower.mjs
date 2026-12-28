// Hit both starters with a real palm. Check each newly cut stem against
// the moving deck, then reset even if the motor is still turning.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 842, height: 486 })
try {
  const result = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    bot.clean()
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const { town } = g, { gardens, meadow } = town
    const { map, changed } = meadow.stripes, turf = map.image.data
    const original = turf.slice()
    const plants = meadow.plots.flatMap(p => p.plants)
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = (key = 'KeyQ') => { input.press(key); input.release(key) }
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
      clod.camera.updateMatrixWorld()
      const playerX = g.walker.pos.clone().project(clod.camera).x
      const engineX = new T.Vector3(x, .5, z).project(clod.camera).x
      need(Math.abs(playerX - engineX) > .09 && Math.abs(engineX) < .86, 'engine hidden on approach')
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
      need(changed.size > 8 && [...changed].every(i => turf[i + 2] && turf[i + 3] &&
        turf[i] === original[i] && turf[i + 1] === original[i + 1]), 'missing stripe or damaged soil colour')
      g.stroll(new T.Vector3(x, .06, z - run + 1.55), 0, false, () => {})
      wait(24)
      tap()
      wait(26)
      need(m.rev > .5, 'no second start')
      g.play('roam')
      need(!meadow.clippings && !changed.size && turf.every((v, i) => v === original[i]), 'stale stripe')
      need(!m.rev && !plants.some(p => p.cut) && !m.wheels[0].rotation.x, 'still mowing after reset')
      const from = t.body.translation()
      wait(23)
      const shift = t.body.translation().z - from.z
      // A loose body settles onto the turf. The tyre follows that
      // sub-centimetre motion, never the previous run's revolutions.
      need(!m.rev && !t.displaced && !plants.some(p => p.cut) && Math.abs(shift) < .01 &&
        Math.abs(m.wheels[0].rotation.x * .129 - shift) < .002, 'rolling after reset')
    }
    // The first strip won't finish the job. Double back over it, then
    // take a U-turn onto fresh grass. The pin follows the handle.
    const lawn = g.guide.places.find(p => p.symbol === 'mower')
    const rig = gardens.mowers.find(m => m.forwardDrive)
    const start = () => {
      g.stroll(rig.approach.clone().setY(.055), 0, false, () => {})
      wait(28)
      tap('KeyC')
      wait(48)
      return g.state.fling
    }
    const f = start()
    const rewards = () => f.claim.lines.filter(line => line.text === 'A cut above')
    const roll = (key, steps) => { input.press(key); wait(steps); input.release(key); wait(22) }
    roll('KeyW', 118)
    const first = meadow.clippings
    need(first > 12 && first < 60 && !f.marks.has('mown') && !rewards().length, 'paid early')
    roll('KeyS', 118)
    need(meadow.clippings === first, 'paid twice for the same clumps')
    input.press('KeyW')
    wait(225)
    input.press('KeyD')
    wait(150)
    input.release('KeyD')
    wait(147)
    input.release('KeyW')
    const paid = meadow.clippings
    need(paid >= 60 && f.marks.has('mown') && rewards().length === 1 && rewards()[0].amount === 2000, 'missing groundskeeper fee')
    need(g.guide.metres(lawn) <= 1 && g.guide.at.distanceTo(lawn.front) > 2, 'stale pin')
    roll('KeyS', 100)
    need(rewards().length === 1, 'duplicate fee')
    g.play('roam')
    wait(20)
    const hurt = start().foot
    hurt.favour({ shinL: 3 })
    input.press('KeyW')
    roll('KeyD', 256)
    input.release('KeyW')
    need(g.walker.limp[0] === 1 && hurt.mowing.busy && hurt.mowing.reach?.curl === 1, 'injured walker left behind on the turn')
    return { cuts, first, paid }
  })
  assert.deepEqual(errors, [])
  assert.equal(result.cuts.length, 2)
  console.log('Lawn patrol', result)
} finally { await browser.close() }
