// Aim at the box on each first landing and operate it with a real Q key.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 800, height: 450 })
try {
  const count = await page.evaluate(() => {
    const { game: g, step, camera, THREE: T } = clod
    bot.clean()
    g.setting({ mode: 'roam', time: 'day', weather: 'clear' })
    g.play('roam')
    const town = g.town, { site, life } = town, { alarms, residents } = life
    life.wild = false
    town.reset()
    const play = site.sound.play.bind(site.sound), scare = residents.scare.bind(residents), heard = [], rings = []
    let box, rate, alarmed = 0, contact
    site.sound.play = (key, o) => {
      if (o?.at && box && box.base.distanceTo(o.at) < .035 && ['tick', 'alarm'].includes(key)) {
        heard.push(key)
        if (key === 'alarm') rings.push(site.time)
      }
      play(key, o)
    }
    residents.scare = (at, radius) => {
      if (box && at.distanceTo(box.base) < .015) alarmed++
      scare(at, radius)
    }
    const wait = (n = 1) => step(n, 1 / rate, false)
    const aim = (i, hz, side = 0) => {
      box = alarms[i]
      rate = hz
      const spot = box.base.clone().addScaledVector(box.out, .733)
      spot.y -= .346
      spot.x += box.out.z * side
      spot.z -= box.out.x * side
      g.stroll(spot.clone(), Math.atan2(-box.out.x, box.out.z), false, () => {})
      wait(4)
      g.rig.pitch = i % 2 ? -.32 : 0
      wait(Math.round(hz * .54))
      if (g.walker.pos.distanceTo(spot) > .066 || !g.walker.onStairs || g.rig.reveal > .04) throw Error('wrong landing ' + i)
      const foot = g.state.fling.foot, hit = foot.then.smack
      contact = null
      foot.then.smack = target => {
        const v = target.at.clone().sub(box.base)
        contact = [v.dot(box.out), Math.hypot(v.y, v.x * box.out.z - v.z * box.out.x)]
        hit(target)
      }
      heard.length = rings.length = alarmed = 0
    }
    const visible = (id, dest = new T.Matrix4()) => site.goods.attachment(id, camera.position, 2, dest)
    const run = (duration, reset = false) => {
      const m = new T.Matrix4(), p = new T.Vector3(), face = new T.Vector3()
      let travel = 0, error = 0, lit = 0
      for (let i = 0; i < Math.ceil(rate * duration); i++) {
        wait()
        if (!visible(box.button, m)) throw Error('button disappeared')
        const d = p.setFromMatrixPosition(m).sub(box.base).dot(box.out)
        box.follow(face)
        travel = Math.max(travel, -d)
        error = Math.max(error, Math.abs(d + .165 - face.sub(box.base).dot(box.out)))
        if (visible(box.light)) lit++
      }
      if (reset) {
        const stair = g.walker.underfoot
        stair.remove()
        if (visible(box.button) || visible(box.light)) throw Error('alarm remained on the missing landing')
        town.reset()
        wait(4)
      }
      return { contact, travel, error, lit, heard: [...heard], times: rings.map(t => t - rings[0]), alarmed,
        dark: !visible(box.light), back: visible(box.button, m) && p.setFromMatrixPosition(m).distanceTo(box.base) < .0001 }
    }
    // Simulated frames run much faster than the speakers. Replay the actual
    // intervals against the audio clock so mixer rate limits still apply.
    const peaks = async times => {
      const hz = 44100, ctx = new OfflineAudioContext(2, hz * 4, hz)
      const sound = new site.sound.constructor()
      sound.open(ctx)
      const ring = () => sound.play('alarm', { k: .81 })
      const stops = times.slice(1).map(t => ctx.suspend(t))
      ring()
      const done = ctx.startRendering()
      for (const stop of stops) {
        await stop
        ring()
        await ctx.resume()
      }
      const samples = (await done).getChannelData(0)
      return times.map(t => {
        const slice = samples.subarray(Math.round(t * hz), Math.round((t + .45) * hz))
        return slice.reduce((p, x) => Math.max(p, Math.abs(x)), 0)
      })
    }
    window.drill = { aim, run, peaks }
    return alarms.length
  })
  assert.equal(count, 23)
  const check = async (i, hz, seconds, offset = 0, reset = false) => {
    await page.evaluate(args => drill.aim(...args), [i, hz, offset])
    await page.keyboard.press('q')
    return page.evaluate(args => drill.run(...args), [seconds, reset])
  }
  const missed = await check(0, 60, .6, .504)
  assert.deepEqual(missed.heard, [])
  assert.equal(missed.lit, 0)
  assert.ok(missed.contact && missed.contact[1] > .4, 'expected a hit on the adjacent wall')
  const rim = await check(0, 60, .5, .289, true)
  assert.ok(rim.lit && rim.contact[1] > .12 && rim.contact[1] < .145, JSON.stringify(rim))
  for (let i = 0; i < count; i++) {
    const hz = [30, 60, 120][i % 3]
    const hit = await check(i, hz, i < 3 ? 3.45 : .51, i % 2 ? -.025 : .027)
    assert.ok(hit.travel > .033 && hit.error < .0001 && hit.back && hit.lit >= hz * .25, i + ' ' + JSON.stringify(hit))
    assert.equal(hit.alarmed, 1)
    assert.deepEqual(hit.heard, i < 3 ? ['tick', 'alarm', 'alarm', 'alarm'] : ['tick', 'alarm'])
    if (i < 3) {
      const peaks = await page.evaluate(times => drill.peaks(times), hit.times)
      console.log(hz, hit.times, peaks)
      assert.ok(peaks.every(p => p > .003 && p > .45 * peaks[0]), 'alarm suppressed in the mix')
    }
    assert.equal(hit.dark, i < 3)
  }
  await check(0, 60, .54)
  await page.keyboard.press('q')
  const repeat = await page.evaluate(() => drill.run(2.93))
  assert.deepEqual(repeat.heard, ['tick', 'alarm', 'tick', 'alarm', 'alarm'])
  assert.ok(repeat.travel > .033 && repeat.alarmed === 1 && repeat.dark, 'a repeat press restarted the drill')
  const fresh = await check(0, 60, .228, .007, true)
  assert.ok(fresh.lit > 0 && fresh.back && fresh.dark)
  assert.deepEqual(errors, [])
  console.log(count, 'working alarms at 30/60/120 Hz, clean miss, timed shutoff and reset')
} finally { await browser.close() }
