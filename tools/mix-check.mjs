// Exercise the real Web Audio graph without writing over the audition recordings.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 160, height: 90 })
try {
  const results = await page.evaluate(async () => {
    const { Sound } = await import('/src/audio/sound.ts'), { Takes } = await import('/src/audio/takes.ts'), { Desk } = await import('/src/audio/desk.ts'), { started } = await import('/src/audio/audition.ts')
    const desk = new Desk(new OfflineAudioContext(2, 1, 48000)), kept = new Takes(), none = new Takes()
    await kept.make(desk)
    // a browser that cannot record at this rate
    await none.make({ ctx: { sampleRate: 1 }, hiss: desk.hiss, string: desk.string, town: desk.town })
    const ear = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    const render = async (play, { volume = 0.8, rain = 0, takes = null } = {}) => {
      const ctx = new OfflineAudioContext(2, 48000, 48000)
      const sound = new Sound()
      sound.takes = takes
      sound.setVolume(volume, 0)
      sound.open(ctx)
      sound.update({ speed: 0, slow: 1, pull: 0, ear, rain })
      play(sound)
      const audio = await ctx.startRendering()
      return [0, 1].map((side) => audio.getChannelData(side).reduce((sum, v) => sum + v * v, 0))
    }
    const hit = (x, e = 'thud') => (sound) => sound.play(e, { at: { x, y: 0, z: 0 } })
    const { MOTORS } = await import('/src/world/cars/motors.ts')
    const run = (motor, engine) => render(s => s.update({ speed: 0, slow: 1, pull: 0, ear, engine, motor }))
    // one for a recording, several when made on the spot
    const parts = async (takes) => {
      let n = 0
      await render((sound) => { n = started(() => hit(0, 'crunch')(sound)) }, { takes })
      return n
    }
    const back = (x, o) => render(hit(x, 'crunch'), { takes: kept, ...o })
    const crowd = await render((sound) => {
      // Saturate the background with inaudible distant events. Only the coin should carry.
      const background = [
        'thud', 'crunch', 'glass', 'cubes', 'crack', 'creak', 'door', 'snap', 'slap', 'splash',
        'step', 'hop', 'flop', 'grab', 'fizz', 'boing', 'trickle', 'geyser', 'skid', 'siren',
        'alarm', 'whistle', 'beep', 'yelp', 'oi', 'meow',
      ]
      for (const e of background) {
        sound.play(e, { at: { x: 1e8, y: 0, z: 0 } })
      }
      sound.play('coin')
    })
    return {
      idle: await run(MOTORS.family, 0), parked: await run(MOTORS.float, 0), winding: await run(MOTORS.float, .7),
      left: await render(hit(-10)), right: await render(hit(10)), far: await render(hit(180)),
      mute: await render(hit(0), { volume: 0, rain: 1 }), rain: await render(() => {}, { rain: 1 }), crowd,
      kept: { left: await back(-10), right: await back(10), far: await back(180), mute: await back(0, { volume: 0 }), parts: await parts(kept) },
      none: { parts: await parts(none), heard: await render(hit(0, 'crunch'), { takes: none }) },
    }
  })
  const { left, right, far, mute, rain, crowd } = results
  assert.ok(results.idle.every(v => v > .1) && results.winding.every(v => v > .1), 'engines can be heard')
  assert.deepEqual(results.parked, [0, 0], 'at rest the electric float is silent')
  assert.ok(left[0] > 2 * left[1] && right[1] > 2 * right[0], 'impacts follow camera position')
  assert.ok(far[1] > 0 && far[1] < right[1] / 4, 'distant impacts recede')
  assert.deepEqual(mute, [0, 0])
  assert.ok(rain.every((v) => v > 0.1), 'rain is audible')
  assert.ok(crowd.every((v) => v > 0.1), 'coin survives a crowded scene')
  const { kept, none } = results
  assert.ok(kept.parts === 1 && none.parts > 1, 'recorded where the browser can, and played from that')
  assert.ok(kept.left[0] > 2 * kept.left[1] && kept.right[1] > 2 * kept.right[0], 'recordings follow camera position')
  assert.ok(kept.far[1] > 0 && kept.far[1] < kept.right[1] / 4, 'distant recordings recede')
  assert.deepEqual(kept.mute, [0, 0])
  assert.ok(none.heard.every((v) => v > 0.1), 'made on the spot when there is no recording')
  assert.deepEqual(errors, [])
  console.log('PASS', results)
} finally {
  await browser.close()
}
