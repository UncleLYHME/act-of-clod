// Run the single HTML from disk with the network disabled, using real time and input.
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { launch } from './browser.mjs'

const file = pathToFileURL(process.argv[2] ?? 'shots/act-of-clod.html')
const browser = await launch()
try {
  const profile = await browser.newContext({ viewport: { width: 1024, height: 576 }, offline: true })
  profile.setDefaultTimeout(15000)
  const errors = [], other = []
  profile.on('weberror', e => errors.push(e.error().message))
  profile.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 260)) })
  profile.on('request', r => { if (r.url() !== file.href && !r.url().startsWith('data:')) other.push(r.url().slice(0, 100)) })
  let page = await profile.newPage()
  const shot = async name => {
    if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/' + name + '.png' })
  }
  const wait = s => page.waitForFunction(s)
  const ready = () => page.waitForFunction('document.documentElement.dataset.ready', null, { timeout: 80000 })
  const button = name => page.getByRole('button', { name, exact: true }).click()
  const key = page.keyboard
  try {
    await page.goto(file.href)
    await ready()
    await page.locator('#loading').waitFor({ state: 'hidden' })
    await shot('title')
    assert.ok(await page.evaluate(() => document.getElementById('licenses').content.textContent.includes('MIT License')))
    await button('Play')
    await page.locator('[data-choice="roam"]').click()
    await button('Start')
    await wait('clod.game.state.fling?.foot?.drive.nearby')
    await key.press('Space')
    await wait('clod.game.walker.pos.y > 1.6')
    await wait('clod.game.walker.grounded')
    await key.press('c')
    await wait('clod.game.guide.gear')
    await key.down('w')
    await wait('clod.game.guide.speed >= 9')
    await key.up('w')
    await key.down('Space')
    await wait('clod.game.guide.speed < 1')
    await key.up('Space')
    await shot('driving')
    await key.press('c')
    await wait('!clod.game.guide.gear')
    await key.press('e')
    await wait('clod.game.state.kind !== "flight"')
    if (await page.locator('.form').count()) await key.press('r')
    await wait('clod.game.state.kind === "aim"')
    await key.down('Space')
    await wait('clod.game.sling.pull > 0.82')
    await key.up('Space')
    await wait('clod.game.state.fling?.claim.total > 0 || clod.game.state.kind === "claim"')
    await key.press('Enter')
    await wait('clod.game.state.kind === "claim"')
    await page.locator('.form').evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)))
    const amount = Number((await page.locator('.form output').innerText()).replace(/\D/g, ''))
    assert.equal(await page.locator('.form .stamp').innerText() === 'Denied', amount === 0)
    await shot('claim')
    const total = await page.evaluate(() => clod.save.lifetime)
    assert.ok(total > 0)
    await page.reload()
    await ready()
    assert.deepEqual(await page.evaluate(() => [clod.save.flings, clod.save.lifetime]), [1, total])
    await page.close()
    page = await profile.newPage()
    await page.goto(file.href)
    await ready()
    assert.deepEqual(await page.evaluate(() => [clod.save.flings, clod.save.lifetime]), [1, total])
    assert.deepEqual(errors, [])
    assert.deepEqual(other, [])
    console.log('Offline jump, drive, exit, fling, claim and saved payout after reload and reopen', { total, requests: other.length })
  } catch (e) {
    console.error(errors, other, await page.evaluate(() => [document.querySelector('[data-doing]')?.textContent, window.clod?.game.state.kind, window.clod?.game.guide.gear, document.querySelector('.sheet')?.className]))
    await shot('problem')
    throw e
  }
} finally { await browser.close() }
