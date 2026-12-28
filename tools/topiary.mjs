// Smack each clipped plant. The duck family answers from its own
// positions, with room for a second call even if a bird gets uprooted.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 920, height: 518 })
try {
  const proof = await page.evaluate(() => {
    bot.clean()
    const { game: g, input, step, THREE: T } = clod
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const { walker: w, town } = g, { site, railway } = town
    const wait = (n = 1) => step(n, 1 / 60, false)
    const tap = key => { input.press(key); input.release(key) }
    const here = (x, z, yaw, y = .1) => { g.stroll(new T.Vector3(x, y, z), yaw, false, () => {}); wait(38) }
    const walk = n => { input.press('KeyW'); wait(n); input.release('KeyW'); wait(14) }
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ at: w.pos, on: w.floor?.name, calls, hit: hit?.name, petals }))
    }
    let hit, petals = 0
    const { row } = railway.topiary, birds = row.filter(b => b.bird), calls = []
    const play = g.sound.play.bind(g.sound), burst = g.particles.burst.bind(g.particles)
    g.sound.play = (e, o) => {
      if (e === 'quack' && o.at?.z > 91 && o.at.z < 93) calls.push({ x: o.at.x, t: site.time })
      play(e, o)
    }
    g.particles.burst = (kind, at, opts) => {
      if (kind === 'leaf' && at.distanceTo(w.pos) < 2.2) petals += opts.n
      burst(kind, at, opts)
    }
    const swat = (b, frames) => {
      const { x, z } = b.body.home.p
      here(x, z - (b.bird ? 1.95 : 1.28), Math.PI)
      walk(22)
      const { then } = g.state.fling.foot, record = then.smack
      then.smack = q => { hit = q.thing; record(q) }
      hit = null
      const now = site.time
      calls.length = petals = 0
      tap('KeyQ')
      wait(15)
      need(hit === b.body && b.shook > now && petals && Math.abs(b.crown.rotation.x) > .015, 'missed or motionless bush')
      wait(frames - 15)
    }
    wait(11)
    need(birds.length === 3 && row.length === 9, 'missing bushes')
    for (const b of row) {
      swat(b, 78)
      if (!b.bird) { need(!calls.length, 'quacking tree'); continue }
      const order = [b, ...birds.filter(other => other !== b)]
      need(calls.length === 3 && calls.every((c, i) => Math.abs(c.x - order[i].body.home.p.x) < .002
        && Math.abs(c.t - calls[0].t - i * .397) < .02), 'wrong answer or timing')
    }
    swat(birds[0], 18)
    birds[1].body.loosen()
    wait(61)
    need(calls.length === 2 && calls[1].x === birds[2].body.home.p.x, 'answer from an uprooted bird')
    town.reset()
    swat(birds[1], 18)
    town.reset()
    wait(64)
    need(calls.length === 1 && row.every(b => b.body.state === 'home' && !isFinite(b.shook)), 'call crossed a reset')

    // A glancing forearm should keep working before the real knock.
    for (const b of [birds[0], row[0]]) {
      const { x, z } = b.body.home.p
      here(x, z - 1.63, Math.PI)
      for (let i = 0; i < 2; i++) {
        const before = site.time
        calls.length = 0
        g.state.fling.foot.then.crash('foreR', b.body, 4, new T.Vector3(0, 0, 4))
        wait(76)
        need(!b.body.knocked && b.shook > before && calls.length === (b.bird ? 3 : 0), 'light brush spent the reaction')
      }
    }

    // Step on the beds, cross both paths and drive into all four sides.
    const beds = g.physics.things.filter(t => t.name === 'Knot garden')
    const curbs = g.physics.things.filter(t => t.name === 'Flower bed')
    const car = town.parked.find(t => t.spec.axles)
    need(beds.length === 12 && curbs.length === 4, 'missing beds')
    for (const side of [-1, 1]) {
      here(60.8 + 2.9 * side, 82.114, 0)
      walk(13)
      petals = 0
      tap('KeyQ')
      wait(41)
      need(petals > 6 && beds.every(t => t.state === 'home'), 'hand hit did not scatter petals gently')
      here(60.8 + 2.9 * side, 83.412, 0)
      petals = 0
      input.press('ShiftLeft')
      walk(20)
      input.release('ShiftLeft')
      need(petals && beds.every(t => t.state === 'home'), 'sprinting should only rustle the hedge')
    }
    here(58.175, 79.996, Math.PI * .75, .611)
    petals = 0
    tap('Space')
    wait(15)
    need(!petals && !w.grounded, 'airborne footstep')
    wait(54)
    need(w.grounded && beds.includes(w.floor) && petals > 4, 'no flowers on landing')
    const landing = petals
    walk(27)
    need(petals > landing, 'missing footfall')
    const trodden = petals
    here(60.11, 72.7, Math.PI)
    petals = 0
    walk(278)
    need(w.pos.z > 89 && w.on && !petals, 'north path blocked')
    here(54.58, 83.37, Math.PI / 2)
    walk(196)
    need(w.pos.x > 66.1 && w.on && !petals, 'west path blocked')
    const losses = []
    for (const [a, speed] of [[0, 17], [Math.PI, 17], [Math.PI / 2, 17], [-Math.PI / 2, 17], [0, 4.6]]) {
      town.reset()
      wait(5)
      here(60.145, 83.394, 0)
      const r = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a)
      car.body.setRotation(r, true)
      car.body.setTranslation(new T.Vector3(-1.753, .73, -7.561).applyQuaternion(r).add(new T.Vector3(60.8, 0, 82.7)), true)
      car.body.setLinvel(new T.Vector3(0, 0, speed).applyQuaternion(r), true)
      wait(87)
      const gone = beds.filter(b => b.state === 'gone')
      need(gone.length && gone.length <= 3 && gone.every(b => !b.spec.object.visible && !b.body.isEnabled()), 'did not crush locally')
      need(!beds.some(b => b.state === 'loose') && curbs.every(c => c.state === 'home' && c.body.isFixed()
        && c.home.p.distanceTo(c.body.translation()) < .001), 'soil moved')
      losses.push(gone.length)
    }
    town.reset()
    wait(10)
    need(beds.every(t => t.state === 'home' && t.body.isEnabled() && t.spec.object.visible), 'garden did not reset')
    return { swats: row.length, replies: birds.length, trodden, losses }
  })
  assert.deepEqual(errors, [])
  console.log(proof)
} finally {
  await browser.close()
}
