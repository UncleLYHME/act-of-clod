// Broken lights, intact bars, then a running shoulder through the sash.
// Use real inputs and loose produce, including rolls too slow to break glass.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const results = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const { town, physics, walker: w } = g
    const fruit = physics.things.find(t => t.name === 'Prize melon')
    const panes = physics.things.filter(t => t.name === 'Greenhouse')
    const broken = () => panes.filter(t => t.state === 'gone')
    const need = (ok, why) => { if (!ok) throw Error(why + ' ' + JSON.stringify({ at: w.pos, broken: broken().map(t => t.home.p) })) }
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (k, opt) => {
      if (opt?.at && Math.abs(Math.abs(opt.at.x) - 38) < 3 && Math.abs(opt.at.z - 33) < 2) sounds.push(k)
      play(k, opt)
    }
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    const results = []
    for (const [x, hz] of [[38, 30], [-38, 60], [38, 120]]) {
      const wait = t => step(Math.round(t * hz), 1 / hz, false)
      const start = (xx = 0, z = 30.66) => {
        town.reset()
        wait(.1)
        g.stroll(new T.Vector3(x + xx, .24, z), Math.PI, false, () => {})
        wait(.58)
        need(!broken().length, 'Lost a pane on reset')
        sounds.length = 0
        return g.state.fling
      }
      const walk = run => {
        if (run) input.press('ShiftLeft')
        input.press('KeyW')
        wait(.66)
        input.release('KeyW')
        input.release('ShiftLeft')
      }
      start(.43)
      walk(false)
      need(w.pos.z < 31.08 && !broken().length, 'Walked through closed glass')
      start(.43)
      input.press('KeyQ')
      input.release('KeyQ')
      wait(.46)
      const glass = broken()[0]
      need(broken().length === 1 && glass.home.p.y > 1 && sounds.includes('glass'), 'One smack should break the upper light')
      walk(false)
      need(w.pos.z < 31.08 && broken().length === 1, 'Walked through a broken light')
      const f = start(.43)
      const bars = physics.things.find(t => t.name === 'Glazing bars' && t.home.p.distanceTo(w.pos) < 1.5 && t.home.p.x > x)
      // A chest can be stopped by a real pane before its event is
      // delivered. Feed that exact before/after pair to the hit handler.
      const chest = g.ragdoll.limbs.chest, body = { kind: 'limb', limb: chest }
      chest.before.set(0, 0, 8)
      g.ragdoll.launch(new T.Vector3())
      f.hit(body, { kind: 'thing', thing: glass }, 8)
      const carry = chest.body.linvel().z
      chest.before.set(0, 0, 2.35)
      f.hit(body, { kind: 'thing', thing: bars }, 2.35)
      need(bars.state === 'home' && !bars.knocked && carry > 7 && carry < 8,
        'Slow slump / glass follow-through ' + [bars.state, carry])
      w.draw(0)
      for (const pane of panes) if (pane.home.p.distanceTo(bars.home.p) < 1.43) f.shatter(pane, new T.Vector3())
      walk(false)
      need(w.pos.z < 31.08 && bars.state === 'home', 'Walked through bare bars')
      start(.43, 29.55)
      walk(true)
      need(bars.state === 'loose' && broken().length === 6 && sounds.includes('snap'), 'Charge missed the frame')
      const travel = []
      for (const sign of [-1, 1]) for (const fast of [false, true]) {
        const fling = start(-2), b = fruit.body
        b.setTranslation({ x: x + .43, y: .68, z: 31.35 - sign * .67 }, true)
        b.setLinvel({ x: 0, y: 0, z: sign * (fast ? 10 : 1.66) }, true)
        fling.blame.on(fruit, true)
        wait(.61)
        const beyond = sign * (b.translation().z - 31.35)
        if (fast) need(beyond > .3 && broken().length === 1 && sounds.includes('glass') && fling.claim.total > 0, 'No breakthrough ' + beyond)
        else need(beyond < -.22 && !broken().length && !sounds.includes('glass'), 'Rolled through glass ' + beyond)
        travel.push(+beyond.toFixed(2))
      }
      const fling = start()
      const marrow = physics.things.find(t => t.name === 'Prize marrow' && t.home.p.x > x && t.home.p.x < x + 2 && t.home.p.z > 33)
      marrow.body.setLinvel({ x: 7, y: 1, z: 0 }, true)
      fling.blame.on(marrow, true)
      wait(.53)
      need(broken().length > 0 && broken().every(t => t.home.p.x === x + 2.5) && sounds.includes('glass'), 'Marrow missed the side lights')
      need(marrow.body.translation().x < x + 2.5, 'Marrow passed through an upright')
      results.push({ x, hz, travel, side: broken().length })
    }
    return results
  })
  assert.deepEqual(errors, [])
  console.log('PASS', results)
} finally {
  await browser.close()
}
