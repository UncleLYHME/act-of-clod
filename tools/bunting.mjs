// Shake a support from the pavement. Then brush the same flags from
// both directions with a free ragdoll while the wire stays in place.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 870, height: 488 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = key => { input.press(key); input.release(key) }
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(9)
    const { town, ragdoll: rag } = g, { waves } = town.bunting
    const play = g.sound.play.bind(g.sound), heard = []
    g.sound.play = (name, cue) => {
      if (cue?.at?.z > 110) heard.push([name, cue.at.y])
      play(name, cue)
    }
    const need = (ok, why) => {
      if (!ok) throw Error(why + JSON.stringify({ at: rag.position(new T.Vector3()), waves, heard: heard.slice(-10) }))
    }
    const lamp = town.site.lamps.find(t => t.name === 'Fair lights' && t.home.p.x > 0 && t.home.p.z === 126.5)
    const { x, z } = lamp.home.p
    g.stroll(new T.Vector3(x, .13, z + .77), 0, false, () => {})
    wait(40)
    tap('KeyQ')
    wait(7)
    need(waves.every(w => !w.w), 'before contact')
    wait(12)
    need(waves[0].x === x && waves[0].y === z && waves[0].w > 1 && !waves[1].w && heard.some(([s]) => s === 'creak'), 'lamp missed')
    const strengths = []
    // The chest alone clears the cloth on the last two passes. On the
    // first of those the shins brush it, on the second the arms do.
    for (const [dir, height, lampGap] of [[-1, 4.54], [1, 4.54], [1, 5.62], [1, 4.2, true]]) {
      town.reset()
      g.stroll(new T.Vector3(0, .16, 124), 0, false, () => {})
      wait(27)
      need(waves.every(w => !w.w), 'stale wave')
      tap('KeyF')
      wait(4)
      need(!rag.held, 'still walking')
      const origin = lampGap ? new T.Vector3(0, height, 126.5) : new T.Vector3(4.961, height, 120.597)
      const forward = lampGap ? new T.Vector3(0, 0, dir) : new T.Vector3(dir, 0, 0)
      rag.move(origin.clone().addScaledVector(forward, -1.73))
      rag.launch(forward.clone().multiplyScalar(11.5).setY(1.8))
      heard.length = 0
      wait(22)
      const delta = rag.position(new T.Vector3()).sub(origin).dot(forward)
      const expected = lampGap ? dir : -dir
      need(delta > 1.35 && waves[0].w * expected > 2 && !waves[1].w, 'cloth did not give at ' + height)
      need(heard.some(([name, y]) => name === 'swish' && y > 4), 'silent fabric')
      strengths.push(waves[0].w)
    }
    return { lamp: [x, z], strengths }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
