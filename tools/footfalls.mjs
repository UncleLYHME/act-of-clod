// Check the cues raised by real steps, including the transition from a
// snowy outdoors to a carpeted hallway. Render each sound with sounds.mjs.
import assert from 'node:assert/strict'
import { TREAD } from '../src/audio/tread.ts'
import { HEIGHT } from '../src/game/stride.ts'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 640, height: 360 })
try {
  const result = await page.evaluate(() => {
    const { game: g, input, step, THREE: T } = clod
    const { sound, walker, town } = g
    const notes = [], play = sound.play.bind(sound)
    sound.play = (name, cue) => {
      if (name === 'step') notes.push({ sound: cue.step, at: cue.at.toArray(), k: cue.k })
      play(name, cue)
    }
    // Even at the shallowest heel strike the controller must clear the
    // base slab. Check every grounded frame, including those between cues.
    let lowest = Infinity
    const wait = n => {
      for (let i = 0; i < n; i++) {
        step(1, 1 / 60, false)
        if (walker.on && walker.grounded) lowest = Math.min(lowest, walker.pos.y)
      }
    }
    function walk(at, yaw, frames) {
      g.stroll(at, yaw, false, () => {})
      wait(12)
      notes.length = 0
      input.press('KeyW')
      wait(frames)
      input.release('KeyW')
      wait(9)
      return notes.slice()
    }
    function weather(w) {
      bot.clean()
      g.setting({ mode: 'single', time: 'day', weather: w })
      g.play('single')
      wait(4)
      return walk(new T.Vector3(-18, .96, 65.5), Math.PI / 2, 56)
    }
    try {
      const dry = weather('clear')
      const verge = walk(new T.Vector3(-61, .06, 56), 0, 88)
      const gravel = walk(new T.Vector3(94.57, .06, 32), 0, 71)
      const zebra = walk(new T.Vector3(94.57, .06, -60.4), 0, 178)
      const train = walk(new T.Vector3(47.82, .63, 81.1), Math.PI / 2, 55)
      const ferry = walk(new T.Vector3(0, 1.15, -158), 0, 92)
      const rain = weather('rain'), storm = weather('storm'), snow = weather('snow')
      const white = walk(new T.Vector3(-61, .06, 56), 0, 88)
      const { spec, shell } = town.buildings[4]
      const inside = walk(new T.Vector3(...shell.to(shell.well.x - .64, .85, -6.7)), -spec.ry, 66)
      const { spout } = town
      spout.time.value = 2
      const pool = walk(new T.Vector3(-1.6, .97, -59.36), Math.PI / 2, 50)
      const from = notes.length
      wait(30)
      const still = notes.length - from
      const rings = spout.ripples.at.array.slice(0, 40)
      const active = () => [...spout.ripples.at.array.slice(0, 40)].filter((x, i) => i % 4 === 3 && x > 0).length
      const marks = active()
      const records = pool.map((n, i) => Math.hypot(rings[4 * i + 1] - n.at[0], rings[4 * i + 2] - n.at[2] - 62))
      const end = walker.pos.toArray()
      spout.reset()
      return { dry, rain, storm, snow, white, verge, gravel, zebra, train, ferry, inside, pool, still, marks, records, end, lowest, reset: active() }
    } finally { sound.play = play }
  })
  const { dry, rain, storm, snow, white, verge, gravel, train, ferry, inside, pool, still, marks, records, end, reset } = result
  const outside = [[dry, TREAD.pavement], [rain, TREAD.wet], [storm, TREAD.wet], [snow, TREAD.snow],
    [white, TREAD.snow], [pool, TREAD.pool], [gravel, TREAD.gravel]]
  for (const [sequence, surface] of outside) {
    assert.ok(sequence.length >= 2 && sequence.every(n => n.sound === surface && n.k > 0 && n.k <= 1), JSON.stringify({ surface, sequence, end }))
  }
  assert.ok(verge.filter(n => n.sound === TREAD.grass).length >= 3, JSON.stringify(verge))
  const crossing = result.zebra.filter(n => Math.abs(n.at[2] + 65.5) <= 3.35)
  assert.ok(crossing.length >= 5 && crossing.every(n => n.sound === TREAD.pavement), JSON.stringify(result.zebra))
  assert.ok(result.zebra[0].sound === TREAD.gravel && result.zebra.at(-1).sound === TREAD.gravel)
  for (const trip of [train, ferry]) {
    assert.ok(trip[0]?.sound === TREAD.pavement && trip.at(-1)?.sound === TREAD.boards, JSON.stringify(trip))
  }
  assert.ok(inside[0]?.sound === TREAD.indoor && inside.some(n => n.sound === TREAD.stairs), JSON.stringify(inside))
  assert.ok(dry.every((n, i) => !i || (n.at[2] - 65.5) * (dry[i - 1].at[2] - 65.5) < 0), 'same foot twice')
  assert.ok(Number.isFinite(result.lowest) && result.lowest >= HEIGHT - .001, 'feet sank into the slab at ' + result.lowest)
  assert.equal(still, 0)
  assert.equal(marks, pool.length)
  assert.ok(records.every(e => e < .001), 'ripples missed the heel')
  assert.equal(reset, 0, 'previous walk left ripples in a new game')
  assert.deepEqual(errors, [])
  console.log('Footsteps', { dry: dry.length, rain: rain.length, storm: storm.length, snow: snow.length, inside: inside.length,
    pool: pool.length, marks, reset, gravel: gravel.length, verge: verge.length, train: train.length, ferry: ferry.length })
} finally { await browser.close() }
