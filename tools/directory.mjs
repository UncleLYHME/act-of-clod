// From the street take a room pin through the lobby, up five floors and back downstairs.
// Use real menu events including an address chosen on the pocket map by touch.
import assert from 'node:assert/strict'
import { launch, ready } from './browser.mjs'

const browser = await launch(), errors = []
try {
  const page = await browser.newPage({ viewport: { width: 850, height: 450 }, hasTouch: true })
  await ready(page, '?manual&q=low&blank', errors)
  const step = (n = 2) => page.evaluate(n => clod.step(n, 1 / 60, false), n)
  const key = async code => { await page.keyboard.press(code); await step() }
  const tap = async selector => { await page.locator(selector).first().tap({ timeout: 3000 }); await step() }
  const button = async name => { await page.getByRole('button', { name, exact: true }).click({ timeout: 3000 }); await step() }
  const shot = async name => {
    if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/' + name + '.png' })
  }
  const state = () => page.evaluate(() => {
    const g = clod.game.guide
    return { level: g.inside?.level, area: g.inside?.area, suite: g.inside?.suite?.number, pinned: g.room?.number,
      arrow: g.instruction, flight: g.flight, destination: g.target?.name }
  })
  const seals = () => page.evaluate(() => {
    const { star, checks } = clod.game.seals
    return [star.visible, checks.count]
  })
  const { x, z, front, well, h } = await page.evaluate(() => {
    bot.clean()
    const { game: g, step, input } = clod
    g.play('roam')
    step(3, 1 / 60, false)
    const office = g.guide.addresses.find(a => a.building.spec.name === 'Regional head office')
    const { spec, shell } = office.building
    const traffic = g.town.life.traffic
    traffic.most = 0
    for (const driver of traffic.drivers) driver.car.leave()
    input.look(-g.rig.yaw / (0.0022 * input.sensitivity), 0)
    step(3, 1 / 60, false)
    return { x: spec.x, z: spec.z, well: shell.well, front: office.front.x, h: spec.z - 6.98 }
  })
  async function walk(axis, target) {
    const delta = await page.evaluate(([a, n]) => n - clod.game.walker.pos[a], [axis, target])
    if (Math.abs(delta) <= 0.11) return
    const k = axis === 'x' ? delta > 0 ? 'd' : 'a' : delta > 0 ? 's' : 'w'
    await page.keyboard.down(k)
    try {
      await page.evaluate(([axis, goal, sign]) => {
        const { game: g, step } = clod
        for (let n = 0; n < 1250 && (goal - g.walker.pos[axis]) * sign > 0.105 && g.state.fling?.foot; n++) step(1, 1 / 60, false)
      }, [axis, target, Math.sign(delta)])
    } finally { await page.keyboard.up(k) }
    await step(7)
    const at = await page.evaluate(() => clod.game.walker.pos)
    assert.ok(Math.abs(at[axis] - target) <= 0.22, 'Missed ' + axis + '=' + target + ' at ' + JSON.stringify(at))
  }
  const across = x => walk('x', x)
  const depth = z => walk('z', z)
  const room = () => page.evaluate(() => { const r = clod.game.guide.room; return r.at.x + r.doorX })
  const turn = z - 7.96 - well.run - 0.64
  await depth(41.4); await across(0.32); await depth(-10.73); await across(front)
  await depth(h)
  assert.equal((await state()).area, 'Hall')
  await key('m')
  // A pin reached from a pointer on the diagram, through a real touch event.
  const plan = page.locator('.floor-plan canvas')
  await button('Up')
  const box = await plan.boundingBox()
  await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.78)
  await step(4)
  assert.equal((await state()).pinned, 103)
  await key('m')
  await button('Clear pin')
  assert.equal((await state()).destination, undefined)
  await page.touchscreen.tap(145, 155)
  await step()
  await page.waitForFunction(() => !clod.input.locked, null, { timeout: 2500 })
  await tap('.thumb.stop')
  await tap('[data-digit="6"]')
  for (let i = 1; i <= 5; i++) {
    await tap('.floor-plan header button:last-child')
    if (i === 2) assert.match(await page.locator('.directory').innerText(), /boardroom/)
  }
  await shot('office-plan')
  await tap('[aria-label^="Pin Room 506,"]')
  assert.match((await state()).arrow, /Up to Floor 5.*506/)
  assert.deepEqual(await seals(), [false, 1])
  for (let i = 0; i < 5; i++) {
    await across(x + well.x - 0.64)
    await depth(turn)
    assert.equal((await state()).flight, i)
    assert.match((await state()).arrow, /Up to Floor 5/)
    await across(x + well.x + 0.64)
    await depth(h)
    assert.equal((await state()).level, i + 1)
  }
  assert.equal((await state()).arrow, 'Room 506')
  assert.deepEqual(await seals(), [true, 0])
  await across(await room())
  await depth(z - 9.06)
  assert.equal((await state()).pinned, undefined)
  assert.equal((await state()).suite, 506)
  await depth(h)
  assert.deepEqual(await seals(), [false, 1])
  // Remove the leaf, then the partition to which the stamp is actually fixed.
  const demolition = await page.evaluate(() => {
    const { game: g, step, THREE: T } = clod
    const { building, rooms } = g.guide.here.floors[5]
    const wall = rooms.find(room => room.number === 506).partition
    const door = building.shell.doors.find(d => d.cell === wall.cell && !d.outside).thing
    door.remove()
    step(2, 1 / 60, false)
    const afterDoor = g.seals.checks.count
    building.breach(wall, new T.Vector3(0, 0, -1))
    step(2, 1 / 60, false)
    return [afterDoor, g.seals.checks.count, g.seals.checks.visible]
  })
  assert.deepEqual(demolition, [1, 0, false])
  console.log('The target star became a check and disappeared with the wall')
  await key('m')
  for (let i = 0; i < 5; i++) await button('Down')
  await page.locator('[aria-label^="Pin Street entrance,"]').press('Enter')
  await step()
  assert.match((await state()).arrow, /Down to Ground/)
  for (let i = 5; i > 0; i--) {
    await across(x + well.x + 0.64)
    await depth(turn)
    assert.equal((await state()).flight, i - 1)
    assert.match((await state()).arrow, /Down to Ground/)
    await across(x + well.x - 0.64)
    await depth(h)
    assert.equal((await state()).level, i - 1)
  }
  await across(front)
  await depth(z + 1.25)
  assert.deepEqual(await seals(), [false, 0])
  assert.equal((await state()).area, undefined)
  assert.equal((await state()).destination, undefined)
  console.log('Touch and keyboard room pins, boardroom, five flights up and down, street exit')

  // The directory must still scroll while the timed course owns the pin.
  await key('m')
  await button('Routes')
  await tap('[data-route="office"]')
  await key('m')
  const rows = page.locator('.directory button')
  const next = page.locator('.directory button[aria-pressed="true"]')
  assert.match(await next.innerText(), /Regional head office\s+Next/)
  for (const [width, height] of [[320, 568], [568, 320], [850, 450]]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => {
      const list = document.querySelector('.directory')
      const row = list.querySelector('[aria-pressed="true"]').getBoundingClientRect()
      const bounds = list.getBoundingClientRect()
      return row.top >= bounds.top && row.bottom <= bounds.bottom
    }, undefined, { timeout: 2000 })
  }
  await rows.first().focus()
  for (let n = 1; n < await rows.count(); n++) await key('ArrowDown')
  assert.ok(await rows.last().evaluate(e => document.activeElement === e && e.getBoundingClientRect().bottom <= e.closest('ol').getBoundingClientRect().bottom + 1), 'could not scroll to the last address')
  await key('Enter')
  assert.equal((await state()).pinned, 3)
  await key('m')
  await depth(h)
  await key('m')
  await button('Up')
  assert.match(await next.innerText(), /104[\s\S]+Next/)
  const locked = page.locator('.directory button').first()
  assert.equal(await locked.getAttribute('aria-disabled'), 'true')
  const hit = await locked.boundingBox()
  await page.touchscreen.tap(hit.x + hit.width / 2, hit.y + hit.height / 2)
  await step()
  assert.equal((await state()).pinned, 104)
  await button('End route')
  assert.equal((await state()).destination, undefined)
  console.log('Street and room directories stay navigable during a route, pin locked until cancellation')
  assert.deepEqual(errors, [])
} finally { await browser.close() }
