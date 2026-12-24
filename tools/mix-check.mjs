// Exercise the real Web Audio graph without writing over the audition recordings.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 160, height: 90 })
try {
  const results = await page.evaluate(async () => {
    const { Sound } = await import('/src/audio/sound.ts')
    const ear = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
    const render = async (play, { volume = 0.8, rain = 0 } = {}) => {
      const ctx = new OfflineAudioContext(2, 48000, 48000)
      const sound = new Sound()
      sound.setVolume(volume, 0)
      sound.open(ctx)
      sound.update({ speed: 0, slow: 1, pull: 0, ear, rain })
      play(sound)
      const audio = await ctx.startRendering()
      return [0, 1].map((side) => audio.getChannelData(side).reduce((sum, v) => sum + v * v, 0))
    }
    const hit = (x) => (sound) => sound.play('thud', { at: { x, y: 0, z: 0 } })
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
      left: await render(hit(-10)), right: await render(hit(10)), far: await render(hit(180)),
      mute: await render(hit(0), { volume: 0, rain: 1 }), rain: await render(() => {}, { rain: 1 }), crowd,
    }
  })
  const { left, right, far, mute, rain, crowd } = results
  assert.ok(left[0] > 2 * left[1] && right[1] > 2 * right[0], 'impacts follow camera position')
  assert.ok(far[1] > 0 && far[1] < right[1] / 4, 'distant impacts recede')
  assert.deepEqual(mute, [0, 0])
  assert.ok(rain.every((v) => v > 0.1), 'rain is audible')
  assert.ok(crowd.every((v) => v > 0.1), 'coin survives a crowded scene')
  assert.deepEqual(errors, [])
  console.log('PASS', results)
} finally {
  await browser.close()
}
