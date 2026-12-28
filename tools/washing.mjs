// Hit the support and the washing, then knock down a post. Nothing
// can stay in the air without the line, or off the line after reset.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'
const { page, browser, errors } = await open('?manual&q=low&blank', { width: 880, height: 506 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(15)
    const { gardens } = g.town, heard = [], who = []
    const play = g.sound.play.bind(g.sound)
    g.sound.play = (e, o) => {
      if (o?.at && g.walker.pos.distanceTo(o.at) < 4) heard.push(e)
      play(e, o)
    }
    const start = (t, d) => {
      const p = t.home.p
      g.stroll(new T.Vector3(p.x, .144, p.z + d), 0, false, () => {})
      wait(35)
      heard.length = 0
      const f = g.state.fling.foot, hit = f.then.smack
      f.then.smack = c => { who.push(c.thing.name); hit(c) }
      return f.then.crash
    }
    const tap = () => { input.press('KeyQ'); input.release('KeyQ'); wait(14) }
    const need = (ok, msg) => {
      if (!ok) throw Error(msg + ' ' + JSON.stringify({ heard, who, at: g.walker.pos }))
    }
    const counts = []
    for (const line of gardens.lines) {
      const posts = g.physics.things.filter(t => t.name === 'Washing line post' && t.home.p.distanceTo(line.rope.position) < 3.5)
      const angles = []
      const [post, other] = posts
      const knock = start(post, .71)
      need(posts.length === 2, 'Posts')
      // Include a full wind cycle, even when we arrive at the turning point.
      for (let i = 0; i < 82; i++) {
        wait(2)
        angles.push(line.load[0].pivot.rotation.x)
      }
      need(Math.max(...angles) - Math.min(...angles) > .022, 'No wind')
      tap()
      need(heard.includes('creak') && !post.knocked && line.shake > .84, 'No tug')
      knock('shinL', post, 1.9, new T.Vector3(1, 0, 0))
      need(line.rope.taut && line.load.every(b => b.t.state === 'home'), 'Early release')
      const b = line.load[2].t
      const hit = start(b, .615)
      tap()
      need(heard.includes('paper') && b.knocked && line.load.filter(p => p.t.state === 'home').length === 3, 'Bad peg')
      wait(30)
      hit('pelvis', other, 9, new T.Vector3(0, 0, -9))
      need(heard.includes('snap') && !line.rope.taut, 'No break')
      wait(145)
      const down = line.load.filter(({ t, pivot }) => t.state === 'loose' && t.body.translation().y < .62 && !pivot.rotation.x && !pivot.rotation.z).length
      const ends = [line.rope.pts[0].p.y, line.rope.pts.at(-1).p.y].sort((a, b) => a - b)
      need(ends[0] < .15 && ends[1] > 2.3, 'Did not release only the broken end ' + ends)
      counts.push(down)
      g.town.reset()
      wait(6)
      const bump = start(post, .87)
      bump('pelvis', post, 1.5, new T.Vector3(0, 0, -1.5))
      wait(3)
      need(post.state === 'loose' && !line.rope.taut && line.load.every(({ t }) => t.state === 'loose'), 'Low speed break')
      need(heard.filter(e => e === 'snap').length === 1, 'Wrong number of snaps')
      g.town.reset()
      wait(6)
      need(line.rope.taut && line.load.every(({ t }) => !t.displaced && t.body.translation().y > 1.68), 'Reset')
    }
    return counts
  })
  assert.deepEqual(errors, [])
  console.log('Pairs on the ground', result)
  assert.deepEqual(result, [4, 4, 4, 4])
} finally { await browser.close() }
