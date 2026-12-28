// A horn at the south bank, a person on the northern quay and
// somebody staying there long enough to interrupt a landing.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 826, height: 470 })
try {
  const result = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input, THREE: T } = clod
    const wait = (n = 1) => step(n, 1 / 60, false)
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    wait(8)
    const { gulls, light, ferry } = g.town.harbour
    const sounds = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (e, c) => { if (e === 'gull' || e === 'foghorn') sounds.push(e); play(e, c) }
    const enter = (x, y, z, yaw = 0) => {
      g.stroll(new T.Vector3(x, y, z), yaw, false, () => {})
      wait(36)
    }
    const need = (ok, text) => {
      if (!ok) throw Error(text + ' ' + JSON.stringify({ at: g.walker.pos, sounds, birds: gulls.birds.map(b => [b.cycle, b.to, b.from]) }))
    }
    const a = gulls.birds[0], b = gulls.birds[1]
    enter(0, .1, -154)
    input.press('KeyW')
    wait(152)
    input.release('KeyW')
    wait(41)
    need((ferry.route.departing || ferry.route.moving) && sounds.includes('foghorn') && sounds.includes('gull'), 'quiet launch')
    need([3, 4, 6].every(i => gulls.birds[i].cycle > 0) && !a.cycle && !b.cycle, 'wrong bank')
    g.town.reset()
    sounds.length = 0
    const horn = light.horn.home.p
    enter(horn.x, horn.y - 1.079, horn.z + .936)
    input.press('KeyQ')
    input.release('KeyQ')
    wait(51)
    need(sounds.includes('foghorn') && a.cycle && b.cycle, 'lighthouse had no effect')
    g.town.reset()
    sounds.length = 0
    enter(a.path.post.x, 1.09, -202.22, Math.PI)
    need(a.cycle > 0 && !b.cycle && sounds.includes('gull'), 'did not startle')
    const last = a.gull.position.clone()
    let speed = 0, closest = 100
    for (let j = 0; j < 434; j++) {
      wait()
      speed = Math.max(speed, last.distanceTo(a.gull.position) * 60)
      if (j > 160) closest = Math.min(closest, a.gull.position.distanceTo(a.path.post))
      last.copy(a.gull.position)
    }
    need(speed < 15 && closest > 2.95 && a.from, 'landing on a visitor')
    enter(0, 1.09, -202.38, Math.PI)
    wait(415)
    need(!a.cycle && a.gull.position.distanceTo(a.path.post) < .001, 'did not return')
    g.town.reset()
    wait(1)
    need(!a.cycle && !a.from && !a.to && !b.cycle, 'did not reset')
    // Approach along the lip of the quay, once from each direction.
    const approaches = []
    for (const sprint of [false, true]) for (const side of [-1, 1]) {
      const post = a.path.post
      g.town.reset()
      enter(post.x + side * 7.9, 1.09, post.z - .52, -side * Math.PI / 2)
      input.press('KeyW')
      if (sprint) input.press('ShiftLeft')
      let below = 100, seen = 0
      for (let n = 0; n < 258; n++) {
        wait()
        const foot = g.walker.pos, bird = a.gull.position
        if (a.cycle && a.cycle < .2) {
          need(side * (bird.x - post.x) < 0, 'flying at a runner')
          seen++
        }
        const head = new T.Vector3(foot.x, Math.min(bird.y, foot.y + .92), foot.z)
        below = Math.min(below, head.distanceTo(bird))
        if (side * (foot.x - post.x) < -1) break
      }
      input.release('KeyW')
      if (sprint) input.release('ShiftLeft')
      need(seen > 18 && side * (g.walker.pos.x - post.x) < -1 && below > 1, 'unsafe pass ' + JSON.stringify({ side, sprint, below, seen }))
      approaches.push(below)
    }
    // Leaving as the bird commits must not produce a half-folded hover.
    enter(a.path.post.x, 1.09, -202.22, Math.PI)
    a.cycle = .731
    wait(4)
    need(a.to > 0 && a.to < 1, 'test missed commitment')
    enter(0, 1.09, -202.38, Math.PI)
    wait(72)
    need(a.from === 1 && a.path.open > .99, 'interrupted pass')
    // Arrivals during the last few wing beats should cause a fresh
    // takeoff, never a pull straight up from the landing.
    a.cycle = .96
    a.from = 0
    enter(a.path.post.x, 1.09, -202.22, Math.PI)
    need(a.from === 0 && a.cycle > 0 && a.cycle < .1, 'late pull-up')
    return { speed, closest, sounds, approaches }
  })
  assert.deepEqual(errors, [])
  console.log('PASS', result)
} finally { await browser.close() }
