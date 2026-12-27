// Disposable Chromium profile. Exercise real files, the confirmation step and refused storage.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low', { width: 960, height: 540 })
page.setDefaultTimeout(15000)
try {
  const button = name => page.getByRole('button', { name, exact: true })
  const options = async () => {
    await button('Settings').click()
    await button('More').click()
  }
  const ready = async () => page.waitForFunction('document.documentElement.dataset.ready', null, { timeout: 60000 })
  const copy = async () => {
    const data = page.waitForEvent('download')
    await button('Download save').click()
    return JSON.parse(await readFile(await (await data).path(), 'utf8'))
  }
  const pick = async text => {
    const picker = page.waitForEvent('filechooser')
    await button('Load save').click()
    await (await picker).setFiles({ name: 'career.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  }
  const apply = async () => {
    await Promise.all([page.waitForEvent('load'), button('Replace and reload').click()])
    await ready()
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction('clod.game.rig.calm')
  // Watch the same faulty bulb with the system preference and the in-game
  // override. At the doorway its light can fill the player's whole view.
  const bulb = () => page.evaluate(() => {
    const { buildings, life } = clod.game.town
    const suite = [...buildings[4].shell.rooms.values()].find(s => s.number === 101)
    const { lights } = life, level = []
    lights.trip(suite, 12)
    for (let i = 0; i < 520; i++) {
      lights.update(1 / 60, suite.at)
      if (i > 40) level.push(lights.circuits.get(suite).now.lamp)
    }
    return Math.max(...level) - Math.min(...level)
  })
  assert.equal(await bulb(), 0)
  await options()
  await button('Full screen').click()
  await page.waitForFunction('!!document.fullscreenElement')
  await button('Exit full screen').click()
  await page.waitForFunction('!document.fullscreenElement')
  const calm = page.getByRole('switch', { name: 'Calm camera' })
  assert.ok(await calm.isChecked())
  await calm.click()
  assert.equal(await page.evaluate(() => clod.game.rig.calm), false)
  assert.ok(await bulb() > 0.1)
  await calm.click()
  assert.equal(await bulb(), 0)
  for (const label of ['Control hints', 'Record replays', 'Adaptive graphics']) await page.getByRole('switch', { name: label }).click()
  await page.evaluate(() => {
    bot.clean()
    bot.fling({ yaw: 0.36, pitch: -0.16, pull: 0.76 })
    const { game, step } = clod
    for (let i = 0; i < 15; i++) step(5)
    bot.finish()
    step(1)
  })
  const original = await page.evaluate(() => {
    const { game, save } = clod
    if (game.replay.frames.length || document.querySelector('.watch,.hud .keys kbd')) throw new Error('ignored settings')
    game.toMenu()
    return save.lifetime
  })
  assert.ok(original > 0)
  await options()
  const file = await copy()
  assert.equal(file.career.lifetime, original)
  assert.equal(file.career.settings.replay, false)
  assert.equal(file.career.settings.adaptive, false)
  await pick('{')
  await page.locator('.problem').waitFor()
  assert.equal(await page.locator('.confirm:visible').count(), 0)
  const short = structuredClone(file)
  delete short.career.people.dusty
  await pick(JSON.stringify(short))
  await page.waitForFunction(() => document.querySelector('.saves input').files[0]?.size > 1)
  await page.locator('.problem').waitFor()
  assert.equal(await page.locator('.confirm:visible').count(), 0)
  file.career.lifetime = 123456
  file.career.visits = ['Clod Mutual HQ']
  const next = JSON.stringify(file)
  await pick(next)
  await button('Cancel').click()
  assert.equal(await page.evaluate(() => clod.save.lifetime), original)
  await pick(next)
  await button('Replace and reload').waitFor()
  await page.evaluate(() => {
    const key = 'act-of-clod.v1', s = JSON.parse(localStorage.getItem(key))
    s.lifetime += 200
    localStorage.setItem(key, JSON.stringify(s))
  })
  await button('Replace and reload').click()
  assert.match(await page.locator('.problem').textContent(), /changed/)
  const popup = page.waitForEvent('popup')
  await page.evaluate(() => { window.open(location.href, '_blank') })
  const other = await popup
  await other.waitForFunction('document.documentElement.dataset.ready')
  await other.getByRole('button', { name: 'Settings', exact: true }).click()
  await other.getByRole('button', { name: 'More', exact: true }).click()
  await pick(next)
  await apply()
  assert.deepEqual(await page.evaluate(() => [clod.save.lifetime, clod.game.guide.count, clod.save.settings.hints]), [123456, 1, false])
  await other.getByText(/Save replaced in another tab/).filter({ visible: true }).waitFor()
  await other.getByRole('switch', { name: 'Control hints' }).click()
  assert.equal(await other.getByRole('button', { name: 'Load save', exact: true }).count(), 0)
  assert.equal(await other.evaluate(() => clod.save.lifetime), original + 200)
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('act-of-clod.v1')).settings.hints), false)
  await other.close()
  await options()
  await button('Undo import').click()
  await page.locator('.confirm').getByText(/Previous/).waitFor()
  await apply()
  assert.equal(await page.evaluate(() => clod.save.lifetime), original + 200)
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('No storage available') },
  }))
  await page.reload()
  await ready()
  await page.locator('.storage-warning').waitFor()
  await options()
  assert.equal(await button('Load save').count(), 0)
  assert.equal((await copy()).game, 'Act of Clod')
  assert.deepEqual(errors, [])
  console.log('Fullscreen, preferences, backup, validation, cancel, stale preview, two-tab import, undo and temporary play passed.')
} finally { await browser.close() }
