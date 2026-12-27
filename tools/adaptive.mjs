// Feed the real game clock a repeatable missed beat. Measuring speed belongs in a separate real-time run.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 150)) })
  await ready(page, '?fps', errors)
  const button = name => page.getByRole('button', { name, exact: true })
  const roam = (capped = false) => page.evaluate(async capped => {
    const { game, post, save, renderer } = clod, raf = window.requestAnimationFrame
    const before = game.scene.environment
    let last = await new Promise(raf.bind(window)), now = last, count = 0
    window.requestAnimationFrame = cb => raf.call(window, time => {
      // All callbacks on one browser tick receive the same timestamp.
      if (last !== time) {
        last = time
        now += (capped || ++count % 3 === 0 ? 2 : 1) * 1000 / 60
      }
      cb(now)
    })
    try {
      game.play('roam')
      const samples = []
      for (let n = 1; n <= (capped ? 96 : 160); n++) {
        await new Promise(done => requestAnimationFrame(done))
        if (capped && (n === 16 || n === 32 || n === 96)) samples.push([post.quality, +post.pixels.toFixed(2), post.plain.samples])
        if (!capped && (n === 120 || n === 160)) samples.push(post.quality)
      }
      return [samples, !!before && before === game.scene.environment, save.settings.quality, renderer.getContext().getError()]
    } finally {
      window.requestAnimationFrame = raf
      game.toMenu()
    }
  }, capped)
  // At 30 Hz even fewer pixels can't make the screen refresh faster. Recover
  // full resolution for Medium once the trial shows that it made no difference.
  assert.deepEqual(await roam(true), [[['high', 1, 4], ['high', 0.76, 2], ['mid', 0.93, 2]], true, 'high', 0])
  await button('Settings').click()
  await page.locator('[data-quality="high"]').click()
  assert.deepEqual(await page.evaluate(() => [clod.post.quality, clod.post.pixels, clod.post.plain.samples]), ['high', 1, 4])
  await page.evaluate(() => clod.game.toMenu())
  await page.setViewportSize({ width: 720, height: 405 })
  await page.waitForFunction(() => clod.post.plain.width === 720)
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
