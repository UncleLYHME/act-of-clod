// Reach for the red handwheel. The post must stop the supply when
// overturned, without erasing a stream already in flight.
import assert from 'node:assert/strict'
import { TREAD } from '../src/audio/tread.ts'
import { open } from './browser.mjs'

const { page, browser, errors } = await open('?manual&q=low&blank', { width: 898, height: 505 })
try {
  const proof = await page.evaluate(wet => {
    bot.clean()
    const { game: g, step, THREE: T, camera, input } = clod
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    let hz = 60
    const wait = (n = 1) => step(n, 1 / hz, false)
    const seconds = t => wait(Math.round(t * hz))
    const tap = k => { input.press(k); input.release(k) }
    wait(12)
    const { town, walker: w, ragdoll: rag } = g, { railway, site } = town
    const s = railway.sprinkler, { post, mechanism: m, jet } = s, { x, z } = post.home.p
    const need = (ok, why) => {
      if (!ok) throw Error(why + ' ' + JSON.stringify({ hz, p: w.pos, hit, mechanism: m, alive: jet.alive, lens: camera.position, clicks }))
    }
    let hit, maxError = 0, clicks = 0, sprays = 0, steps = 0, count = 0, closest = 99
    const smack = post.spec.onSmack, play = g.sound.play.bind(g.sound)
    post.spec.onSmack = (me, o) => { hit = o.at.clone(); smack(me, o) }
    g.sound.play = (e, o) => {
      if (e === 'sprinkler') clicks++
      if (e === 'spatter') sprays++
      if (e === 'step' && o.step === wet && o.at?.distanceTo(post.home.p) < 6) steps++
      play(e, o)
    }
    function approach(i) {
      s.reset()
      const a = Math.PI * i / 4
      g.stroll(new T.Vector3(x + Math.sin(a) * 1.956, .106, z + Math.cos(a) * 1.956), -a, false, () => {})
      seconds(.771)
      input.press('KeyW')
      seconds(.48)
      input.release('KeyW')
      seconds(.371)
      need(!m.open && !jet.alive && railway.hint(w.pos)?.includes('sprinkler'), 'no prompt on approach')
      if (!g.rig.calm) need(g.rig.shoulder.offset > .51, 'valve behind the player')
      hit = null
      clicks = sprays = 0
      tap('KeyQ')
      let error = Infinity
      for (let t = 0; t < .477 * hz; ++t) {
        wait()
        if (t / hz < .106) need(!m.open && !jet.alive, 'opened before the hand arrived')
        const palm = rag.hand('L', new T.Vector3())
        error = Math.min(error, Math.hypot(Math.hypot(palm.x - x, palm.z - z) - .236, palm.y - 1.118))
        closest = Math.min(closest, camera.position.distanceTo(w.pos))
      }
      maxError = Math.max(maxError, error)
      need(error < .086 && hit && Math.abs(hit.y - 1.118) < .046 && m.open && jet.alive && m.wheel === 1, 'missed red valve')
      count++
    }
    for (const rate of [60, 30, 120]) {
      hz = rate
      for (let i = 0; i < 8; ++i) {
        approach(i)
        if (i % 4 === 0) need(isFinite(s.soaked) && sprays, 'stream passed through player')
        tap('KeyQ')
        seconds(.252)
        need(!m.open && jet.alive, 'tap erased water in flight')
        seconds(1.14)
        need(!jet.alive && !m.pressure && !m.wheel && clicks === m.clicks, 'mechanism did not stop')
      }
    }
    hz = 60
    g.rig.calm = true
    approach(4)
    need(!g.rig.shoulder.offset, 'forced a pan in calm mode')
    g.rig.calm = false
    camera.aspect = .53
    camera.updateProjectionMatrix()
    seconds(.82)
    camera.updateMatrixWorld()
    const onScreen = s.at.clone().project(camera)
    need(Math.abs(onScreen.x) < .96 && Math.abs(onScreen.y) < .96, 'valve off screen in portrait')
    camera.aspect = 898 / 505
    camera.updateProjectionMatrix()

    // Run to the timer. Verify the splatter against the player's limbs,
    // the wet footprint on the walk, and the sound after the water stops.
    seconds(19.24)
    need(!m.open && !jet.alive && m.clicks === 72 && clicks === 72 && sprays > 2, 'automatic cut-off or click timing')
    const full = { clicks, sprays }
    const spot = new T.Vector3()
    for (let dx = -5; dx <= 5; dx += .21) {
      spot.set(x + dx, .05, z)
      if (jet.paving.wet(spot)) break
    }
    need(jet.paving.wet(spot) && s.splash(spot, .48), 'no puddle')
    g.stroll(new T.Vector3(x - 5.2, .1, z + .691), Math.PI / 2, false, () => {})
    seconds(.51)
    input.press('KeyW')
    seconds(2.84)
    input.release('KeyW')
    need(steps > 0 && w.pos.x > x + 4, 'dry or blocked path')
    seconds(10)
    need(!jet.paving.object.visible && !s.splash(spot, .48), 'did not drain')

    // Keep the flow constant per game second when a hit slows
    // everything down, and again under the longer steps of a late frame.
    approach(4)
    seconds(1.3)
    const checkLip = (length, rise) => {
      const frame = jet.picture.object.geometry, start = frame.getAttribute('origin')
      const tip = new T.Vector3(x + length * Math.sin(m.angle), 1.316 + Math.abs(length) * rise, z + length * Math.cos(m.angle))
      const p = new T.Vector3()
      for (let j = 0; j < frame.instanceCount; ++j) {
        if (p.fromBufferAttribute(start, j).distanceTo(tip) < .0001) return
      }
      need(false, 'gap between the outlet and the jet at ' + length)
    }
    const flow = n => {
      const start = site.time, before = jet.serial
      for (let i = 0; i < n; i++) {
        wait()
        checkLip(.247, .457)
        checkLip(-.173, .167)
        need(jet.alive < jet.drops.length && jet.alive > 24, 'spray ran dry or exhausted the pool')
      }
      const rate = (jet.serial - before) / (site.time - start)
      need(Math.abs(rate - 180) < 8, 'flow changed with step size ' + rate)
      return Math.round(rate)
    }
    const rates = [flow(60)]
    g.state.fling.linger(1)
    rates.push(flow(59))
    hz = 20
    rates.push(flow(80))
    hz = 60
    input.press('KeyS')
    seconds(.73)
    input.release('KeyS')
    const car = town.parked.find(t => t.spec.axles)
    car.body.setTranslation(new T.Vector3(x - 6.52, .71, z), true)
    car.body.setRotation(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2), true)
    car.body.setLinvel(new T.Vector3(21, 0, 0), true)
    for (let i = 0; i < 46 && post.state === 'home'; ++i) wait()
    wait(3)
    need(post.state !== 'home' && !m.open && jet.alive && !s.hint(post.home.p), 'post stayed on after a crash')
    seconds(1.47)
    need(!jet.alive, 'sprayed from a broken post')
    town.reset()
    wait(5)
    need(post.state === 'home' && !m.open && !m.clicks && !jet.paving.object.visible && !isFinite(s.soaked), 'reset did not restore the post')
    approach(2)
    town.reset()
    wait(3)
    need(!m.open && !jet.alive && !jet.picture.object.visible, 'spray survived a reset')
    return { count, maxError, closest, full, steps, rates }
  }, TREAD.wet)
  assert.deepEqual(errors, [])
  console.log(proof)
} finally {
  await browser.close()
}
