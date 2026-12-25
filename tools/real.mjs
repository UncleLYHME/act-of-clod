// Plays one fling with real mouse and keyboard events against the running loop. node tools/real.mjs
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?q=low', { width: 320, height: 180 })
const state = () => page.evaluate('({ kind: clod.game.state.kind, pull: clod.game.sling.pull, yaw: clod.game.sling.yaw, locked: clod.input.locked, nerve: clod.game.state.fling?.nerve })')
const until = (js, timeout = 40000) => page.waitForFunction(js, null, { timeout })
const need = (ok, what) => { if (!ok) throw new Error(`expected ${what}`) }

// this is about hands, not eyes: without a graphics card the buildings take a second a frame
const buildings = (on) => page.evaluate(`clod.game.scene.traverse((o) => { if (o.isBatchedMesh) o.visible = ${on} })`)

try {
  await buildings(false)
  // what sounds come back from goes up after the first click, not during it, and the noise of a button does not hurry it
  await page.evaluate("addEventListener('pointerdown', () => { const s = clod.game.sound; s.play('pick'); window.first = { picked: s.last.has('pick'), echo: !!s.studio.desk.echo.buffer } }, { once: true }); 0")
  await page.mouse.click(2, 2)
  const first = await page.evaluate('window.first')
  need(first?.picked && !first.echo, `the first click to leave the echo for later: ${JSON.stringify(first)}`)
  await until('clod.game.sound.studio?.desk.echo.buffer')
  // a hidden tab that still gets frames, as in Firefox, stays quiet
  const rain = 'clod.game.sound.studio.air.rain.level.gain.value'
  await page.evaluate("clod.game.setting({ mode: 'single', time: 'day', weather: 'storm' })")
  await until(`clod.game.sound.studio && ${rain} > 0.05`)
  const hide = (on) => page.evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, value: ${on} }); document.dispatchEvent(new Event('visibilitychange'))`)
  await hide(true)
  // two chances to go wrong, and then long enough to hear it, by the clock of the sound
  await page.evaluate('requestAnimationFrame(() => requestAnimationFrame(() => { window.since = clod.game.sound.live.currentTime })); 0')
  await until('clod.game.sound.live.currentTime > window.since + 1')
  need(await page.evaluate(rain) < 0.01, 'no rain in a hidden tab')
  await hide(false)
  await until(`${rain} > 0.05`)
  await page.evaluate("delete document.hidden; clod.game.setting({ mode: 'single', time: 'day', weather: 'clear' })")
  await page.getByRole('button', { name: 'Play' }).dispatchEvent('click')
  await page.getByRole('button', { name: 'Night' }).dispatchEvent('click')
  await page.getByRole('button', { name: 'Start' }).dispatchEvent('click')
  await until('clod.game.state.kind === "aim" && clod.input.locked')
  await page.mouse.move(160, 90)
  await page.mouse.move(200, 84, { steps: 4 })
  await page.mouse.down()
  await until('clod.game.sling.pull > 0.6')
  need(Math.abs((await state()).yaw) > 0.01, 'the mouse to turn the sling')
  await page.mouse.up()
  await until('clod.game.state.kind === "flight"')
  await page.keyboard.press('Space')
  await until('clod.game.state.fling.nerve < 100')
  await page.keyboard.press('KeyP')
  await page.getByRole('button', { name: 'Carry on' }).dispatchEvent('click')
  await until('clod.input.wantLock')
  await until('clod.game.state.fling.claim.lines.length > 0')
  await page.keyboard.press('Enter')
  await until('clod.game.state.kind === "claim"')
  await page.waitForSelector('.form output')
  await until('!clod.input.locked')
  await page.keyboard.press('KeyR')
  await until('clod.game.state.kind === "aim"')
  await buildings(true)
  const frame = await page.evaluate(() => new Promise((done) => {
    let n = 0
    const t0 = performance.now()
    const tick = () => (++n === 12 ? done((performance.now() - t0) / 12) : requestAnimationFrame(tick))
    requestAnimationFrame(tick)
  }))
  need(errors.length === 0, `no errors, got ${errors.join(' | ')}`)
  console.log('PASS real input', { msPerFrameSoftwareGl: Math.round(frame) })
} catch (e) {
  console.log('FAIL', e.message, await state(), errors)
  process.exitCode = 1
}
await browser.close()
