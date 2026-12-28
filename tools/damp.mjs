// Contact with water should be visible on the clothes it actually touched.
// Drive the same jets that we walk through. Check shelter and a clean retry.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { WASH } from '../src/world/layout.ts'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 888, height: 500 })
try {
  const proof = await page.evaluate(({ x, z, start, gate }) => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const { town, walker: w } = g, { sprinkler } = town.railway
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = k => { input.press(k); input.release(k) }
    const at = (u, y, v, yaw = 0) => { g.stroll(new T.Vector3(u, y, v), yaw, false, () => {}); wait(42) }
    const sky = weather => g.setting({ time: 'day', weather })
    const damp = () => g.doll.damp
    const wet = part => Math.max(0, ...damp().panels?.filter(p => p.part === part).map(p => p.level) ?? [])
    const need = (yes, why) => {
      if (!yes) throw Error(why + ' ' + JSON.stringify({ who: g.save.outfit, pos: w.pos, level: damp().level,
        squint: g.doll.head.squint, face: sprinkler.jet.face, info: damp().panels?.map(p => [p.part, p.level]) }))
    }
    sky('clear')
    let squints = 0, shirts = 0
    for (const id of ['gary', 'nana', 'dusty', 'unit']) {
      g.save.outfit = id
      g.tryOn({})
      g.play('roam')
      wait(10)
      at(60.8, .1, 80.33, Math.PI)
      input.press('KeyW')
      wait(31)
      input.release('KeyW')
      wait(16)
      need(!damp().level, 'already soaked')
      const cloth = damp().cloth
      const snapshot = () => cloth.map(({ mesh }) => ['color', 'aLook'].map(a => mesh.geometry.getAttribute(a).array.slice()))
      const before = snapshot()
      tap('KeyQ')
      let shut = 0, low = Infinity
      for (let i = 0; i < 95; i++) {
        wait()
        need(isFinite(sprinkler.soaked) || !damp().level, 'soaked before impact')
        if (sprinkler.spot) low = Math.min(low, sprinkler.spot.y)
        if (g.doll.head.squint) shut++
      }
      need(shut && !g.doll.head.squint, 'no blink or eyes stuck')
      squints += shut
      need(wet('shirt') > .68 && (low < .88 || !wet('shoe')), 'wrong garment')
      const after = snapshot()
      need(after[0][0].some((v, i) => v < before[0][0][i]), 'shirt colour unchanged')
      shirts++
      if (id === 'gary') {
        cloth.forEach(({ mesh, coverage }, j) => {
          if (coverage === 1) return
          const last = 4 * Math.round(mesh.geometry.getAttribute('color').count * coverage)
          need(last > 0 && last < after[j][0].length && after[j].every((list, a) =>
            list.subarray(last).every((v, i) => v === before[j][a][i + last])), 'cloth shader on bare forearm')
        })
      }
      g.play('roam')
      wait(5)
      need(!damp().level && snapshot().every((set, j) =>
        set.every((arr, a) => arr.every((v, i) => v === before[j][a][i]))), 'wet after retry')
    }
    g.save.outfit = 'gary'
    g.tryOn({})
    g.play('roam')
    wait(12)
    at(60.8, .1, 81.66, 0)
    sprinkler.post.spec.onSmack()
    for (let i = 0; i < 72; ++i) {
      wait()
      need(!g.doll.head.squint, 'squinted from a jet on the back of the head')
    }
    need(isFinite(sprinkler.soaked) && wet('shirt') > .65, 'jet went through the back of the head')
    g.play('roam')
    wait(12)
    at(0, 1.081, -162.79)
    need(w.pos.y > 1.8 && !damp().level, 'water through ferry deck')
    at(7, .05, -161.4)
    need(wet('shoe') === 1 && wet('trousers') === 1 && !wet('shirt'), 'waterline too high or low')
    input.press('KeyS')
    wait(14)
    tap('Space')
    wait(96)
    input.release('KeyS')
    const wetFoot = wet('shoe')
    need(w.pos.z > -159 && wetFoot > .5 && wetFoot < 1, 'lost wet clothes leaving pool')
    wait(100)
    need(wet('shoe') < wetFoot && !wet('shirt'), 'not drying')
    g.play('roam')
    town.spout.time.value = 2
    at(-1.6, .97, -59.36)
    need(wet('shoe') > .9 && !wet('shirt'), 'dry feet in the fountain')
    town.spout.salute()
    wait(24)
    need(wet('shirt') > .5, 'geyser missed shirt')
    g.play('roam')
    at(47.96, .595, 77.437)
    sky('rain')
    wait(92)
    need(!damp().level && w.pos.y > 1.2, 'rain through the station roof')
    at(44, .1, 81.1)
    wait(91)
    need(wet('shirt') > .21, 'rain had no effect')
    const { spec, shell } = town.buildings[4]
    at(...shell.to(shell.well.x - .64, .85, -6.7), -spec.ry)
    const under = wet('shirt')
    wait(92)
    need(wet('shirt') < under, 'still raining inside')
    sky('clear')
    g.play('roam')
    wait(10)
    at(x + 1.68, .15, start + .43, -Math.PI / 2)
    tap('KeyC')
    wait()
    bot.transfer(true)
    wait(40)
    input.press('KeyW')
    let jets = 0
    for (let i = 0; i < 719 && w.pos.z > z - gate - 2; ++i) {
      wait()
      jets = Math.max(jets, town.wash.cycle.spray)
      need(g.state.fling.foot.drive.car && !damp().level && !g.doll.head.squint, 'car roof leak')
    }
    input.release('KeyW')
    need(jets > .8 && w.pos.z < z - gate, 'car missed wash')
    g.play('roam')
    at(x, .15, z + gate + 2.31)
    input.press('KeyW')
    for (let i = 0; i < 422 && w.pos.z > z - gate - 2; ++i) wait()
    input.release('KeyW')
    need(wet('shirt') > .75 && w.pos.z < z - gate, 'dry walk through wash')
    return { shirts, squints, jets, wetFoot, walkThrough: wet('shirt') }
  }, WASH)
  assert.deepEqual(errors, [])
  console.log('PASS', proof)
} finally {
  await browser.close()
}
