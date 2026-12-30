// A walk through HQ and a drive, using the same controls as a player.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low', { width: 720, height: 405 })
try {
  const result = await page.evaluate(() => {
    const { game, input, step, THREE } = clod
    const advance = n => step(n, 1 / 60, false)
    const tap = key => { input.press(key); input.release(key); advance(1) }
    bot.clean()
    game.play('single')
    // The Tourer's door opens into a live lane. Keep the approach clear
    // for this walk, as in boarding.mjs. Traffic has its own collision cases.
    game.town.life.traffic.most = 0
    for (const driver of game.town.life.traffic.drivers) driver.car.leave()
    advance(2)
    const front = game.town.buildings[0].shell.doors.find(d => d.thing.name === 'Front door').thing
    const start = front.home.p.clone().setY(0.8)
    start.z -= 2
    game.stroll(start, Math.PI, false, () => {})
    const w = game.walker, f = game.state.fling
    input.press('KeyW')
    const crossed = new Set()
    for (let i = 0; i < 180 && w.pos.z < 65; i++) {
      advance(3)
      for (const { thing: t } of game.town.buildings[0].shell.doors) {
        if (t.home.p.distanceTo(t.body.translation()) > .4 && t.state === 'home') crossed.add(t)
      }
    }
    input.release('KeyW')
    const swung = [...crossed]
    const opened = swung.length, billed = swung.some(t => f.claim.touched.has(t.id))
    const after = w.pos.z
    const car = game.town.parked[0], pos = car.home.p.clone()
    pos.x += 1.6
    w.start(new THREE.Vector3(pos.x, 0, pos.z), 0, false)
    advance(5)
    tap('KeyC')
    bot.transfer(true)
    const boarded = f.foot?.drive.car === car
    input.press('KeyW')
    input.press('KeyD')
    advance(44)
    const distance = w.pos.distanceTo(car.home.p), yaw = w.yaw
    const wheels = car.spec.object.children
    const rolling = wheels.some(t => Math.abs(t.rotation.x) > 0.01)
    const steering = wheels.some(t => t.position.z > 0 && t.rotation.y < -0.01)
    input.release('KeyW')
    input.release('KeyD')
    input.press('Space')
    advance(40)
    input.release('Space')
    const stopped = w.vel.length()
    input.press('KeyS')
    advance(24)
    const reverse = w.vel.x * Math.sin(w.yaw) + w.vel.z * Math.cos(w.yaw)
    input.release('KeyS')
    input.press('Space')
    advance(30)
    input.release('Space')
    tap('KeyC')
    bot.transfer(false)
    const exited = !f.foot?.drive.car
    advance(10)
    const ground = w.pos.y
    tap('Space')
    advance(20)
    const jump = w.pos.y - ground
    game.toMenu()
    game.play('single')
    advance(3)
    const reset = swung.every(t => t.home.p.distanceTo(t.body.translation()) < 0.01)
    return { rolling, steering, reverse, billed, reset, opened, after, boarded, distance, yaw, stopped, exited, jump }
  })
  console.log(result)
  assert.ok(result.reset && !result.billed)
  assert.ok(result.rolling && result.steering && result.reverse < -1)
  assert.ok(result.opened >= 3 && result.after > 64)
  assert.ok(result.boarded && result.distance > 1 && result.yaw < -0.1)
  assert.ok(result.stopped < 1 && result.exited && result.jump > 0.5)

  const claim = await page.evaluate(() => {
    bot.clean()
    bot.fling({ pitch: -0.16, yaw: 0.36, pull: 0.76 })
    const f = clod.game.state.fling
    for (let i = 0; i < 13; i++) clod.step(6, 1 / 60, true)
    bot.finish()
    clod.step(2, 1 / 60, false)
    return {
      frames: clod.game.replay.frames.length,
      awards: f.claim.lines.filter(l => l.text === 'Paper trail').length,
      lifetime: clod.save.lifetime,
    }
  })
  assert.ok(claim.frames >= 3 && claim.frames <= 42)
  assert.equal(claim.awards, 1)
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.locator('.watch').click()
  const index = () => page.evaluate(() => clod.game.replay.index)
  const film = page.locator('.projection')
  await film.getByRole('button', { name: 'Pause' }).click()
  await page.evaluate(() => clod.step(90))
  assert.equal(await index(), 0)
  const seek = Math.floor(claim.frames / 2) - 1
  await film.getByRole('slider').fill(String(seek))
  await page.keyboard.press('ArrowRight')
  assert.equal(await index(), seek + 1)
  await film.getByRole('button', { name: 'Slow motion' }).click()
  await film.getByRole('button', { name: 'Play' }).click()
  const fps = await page.evaluate(() => { clod.step(24); return clod.game.replay.fps })
  assert.equal(await index(), (seek + 1 + Math.floor(fps / 5)) % claim.frames)
  for (const [width, height] of [[390, 844], [844, 390], [720, 405]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => clod.step(2))
    const box = await film.locator('.film').boundingBox()
    assert.ok(box && box.width > 100 && box.height > 90 && box.y >= 0 && box.y + box.height <= height)
    assert.equal(await page.evaluate(() => clod.renderer.getContext().getError()), 0)
  }
  await page.locator('.screening [data-back]').click()
  assert.equal(await page.evaluate(() => clod.save.lifetime), claim.lifetime)
  assert.equal(await page.evaluate(() => clod.game.replay.screen), null)
  await page.evaluate(() => clod.game.toMenu())
  assert.equal(await page.evaluate(() => clod.game.replay.frames.length), 0)
  assert.deepEqual(errors, [])
  console.log('Door, vehicle, on-foot, replay controls, resize, payout and release passed.')
} finally { await browser.close() }
