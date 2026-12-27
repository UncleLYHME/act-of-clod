// Feed the real game clock a repeatable missed beat. Measuring speed belongs in a separate real-time run.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 405 }, deviceScaleFactor: 1 })
  const errors = []
  await ready(page, '?fps', errors)
  const button = name => page.getByRole('button', { name, exact: true })
  const roam = () => page.evaluate(async () => {
    const { game, post, save, renderer } = clod, raf = window.requestAnimationFrame
    const before = game.scene.environment
    let last = await new Promise(raf.bind(window)), now = last, count = 0
    window.requestAnimationFrame = cb => raf.call(window, time => {
      // All callbacks on one browser tick receive the same timestamp.
      if (last !== time) {
        last = time
        now += (++count % 3 ? 1 : 2) * 1000 / 60
      }
      cb(now)
    })
    try {
      game.play('roam')
      const samples = []
      for (let n = 1; n <= 160; n++) {
        await new Promise(done => requestAnimationFrame(done))
        if (n === 120 || n === 160) samples.push(post.quality)
      }
      return [samples, !!before && before === game.scene.environment, save.settings.quality, renderer.getContext().getError()]
    } finally {
      window.requestAnimationFrame = raf
      game.toMenu()
    }
  })
  assert.deepEqual(await roam(), [['high', 'mid'], true, 'high', 0])
  await button('Settings').click()
  await button('More').click()
  await page.getByRole('switch', { name: 'Adaptive graphics' }).click()
  assert.equal(await page.evaluate(() => clod.post.quality), 'high')
  await page.evaluate(() => clod.game.toMenu())
  assert.deepEqual(await roam(), [['high', 'high'], true, 'high', 0])
  await button('Settings').click()
  await page.locator('[data-quality="mid"]').click()
  assert.deepEqual(await page.evaluate(() => [clod.post.quality, !!clod.game.scene.environment]), ['mid', false])
  assert.deepEqual(errors, [])
  console.log('Sustained 45 fps lowered detail and kept the lights and preference. Disabling adaptation restored Best. Manual Medium changed the lighting.')
} finally { await browser.close() }
