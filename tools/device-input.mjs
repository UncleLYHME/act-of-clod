import assert from 'node:assert/strict'

/** Check DOM codes, including alternatives that the pictured keyboard groups together. */
export async function bindings(page) {
  const read = () => page.evaluate(() => clod.input.read(1 / 60))
  const keys = [
    ['w ArrowUp', 'y', 1], ['s ArrowDown', 'y', -1], ['a ArrowLeft', 'x', -1], ['d ArrowRight', 'x', 1],
    ['i', 'lookY', -1], ['k', 'lookY', 1], ['j', 'lookX', -1], ['l', 'lookX', 1],
    ['ShiftLeft ShiftRight', 'grab'], ['Space', 'flop'], ['c', 'cancel'], ['f', 'tantrum'],
    ['m', 'map'], ['Enter', 'file'], ['e', 'use', 'KeyE'], ['p Escape', 'pause'], ['r', 'retry'], ['/', 'help'],
    ['1', 'stunt', 0], ['2', 'stunt', 1], ['3', 'stunt', 2], ['4', 'stunt', 3],
  ]
  const still = await read()
  for (const [options, action, wanted = true] of keys) for (const key of options.split(' ')) {
    await page.keyboard.down(key)
    const down = await read(), held = await read()
    await page.keyboard.up(key)
    const released = await read()
    const result = action.startsWith('look') ? Math.sign(down[action]) : down[action]
    assert.ok(result === wanted && released[action] === still[action], key + ' to press and release ' + action)
    if (key === 'Space') assert.ok(held.pull && !held.flop && !released.pull, 'one jump per press, steady braking while held')
    if (key === 'e' || key === 'c') assert.ok(!down.file && down.use && !held.use && held.useHeld === down.use && !released.useHeld, key + ' only interacts')
    if (wanted === true && action !== 'grab') assert.ok(!held[action], key + ' to trigger only once')
  }
  for (const [code, key, up] of [['KeyM', '?', ','], ['Minus', '?', 'ß'], ['Digit7', '/', '7'], ['Slash', '-', '-']]) {
    const result = await page.evaluate(({ code, key, up }) => {
      const { input } = clod
      dispatchEvent(new KeyboardEvent('keydown', { code, key }))
      const { help, map } = input.read(1 / 60), lit = input.lit().has('Slash')
      dispatchEvent(new KeyboardEvent('keyup', { code, key: up }))
      return { help, map, lit, stuck: input.lit().has('Slash') }
    }, { code, key, up })
    assert.deepEqual(result, { help: key !== '-', map: false, lit: key !== '-', stuck: false }, code + ' types ' + key)
  }
}

// A small WebKit window can capture the mouse while it is still outside.
// It sends the same correction every frame, even with the mouse at rest.
export async function pointerLock(page) {
  const [drift, aim, adjusted, across, combined, drag] = await page.evaluate(() => {
    const { input } = clod
    input.read(1 / 60)
    const move = (clientX, clientY, movementX, movementY, buttons = 0) => {
      window.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX, clientY, movementX, movementY, buttons }))
    }
    const read = () => {
      const c = input.read(1 / 60)
      return [c.lookX, c.lookY]
    }
    const x = innerWidth + 100, y = innerHeight + 69
    let locked = true
    Object.defineProperty(input, 'locked', { configurable: true, get: () => locked })
    try {
      for (let n = 0; n < 6; n++) {
        move(40, y, 0, -70)
        move(x, y, -101, -70)
        move(-17, 30, 17, 0)
      }
      const still = read()
      move(200, 100, -101, -70)
      const aim = read()
      move(x, y, 17, -13)
      const adjusted = read()
      move(40, y, -101, -70)
      const across = read()
      move(x, y, -143, -83)
      const combined = read()
      locked = false
      move(x, y, -101, -70, 1)
      return [still, aim, adjusted, across, combined, read()]
    } finally { delete input.locked }
  })
  assert.ok(drift.every(n => n === 0), 'no turn from an offscreen lock correction, got ' + drift)
  assert.ok(aim.every(n => n < 0) && adjusted[0] > 0 && adjusted[1] < 0, 'genuine mouse motion under pointer lock')
  assert.ok(across[0] === aim[0] && across[1] === 0, 'a horizontal turn with no vertical drift, got ' + across)
  assert.ok(Math.abs(combined[0] / aim[0] - 42 / 101) < .001 && combined[1] === adjusted[1], 'only motion beyond the correction, got ' + combined)
  assert.ok(String(aim) === String(drag), 'a drag without pointer lock to keep turning')
}

export async function confirmWithKeys(hit, digit, title, destination) {
  const decision = await hit(digit)
  assert.equal(decision.title, title + '?')
  assert.equal(decision.focus, 'Cancel')
  assert.equal((await hit(digit)).focus, 'Cancel', 'repeating the number cannot confirm')
  assert.equal((await hit('Escape')).title, 'On hold')
  await hit(digit)
  assert.equal((await hit('ArrowRight')).focus, title)
  assert.equal((await hit('Enter')).kind, destination)
}

export async function confirmWithPad(stick, tap, step) {
  await stick(1, 0, 0, 0)
  assert.equal((await tap(2)).title, 'Back to the sling?')
  assert.equal((await step(36)).focus, 'Keep playing', 'steering through the prompt must be safe')
  await stick(0, 0, 0, 0)
  await step()
  assert.equal((await tap(15)).focus, 'Back to the sling')
  await tap(0)
}

export async function touchHandle({ page, shot }, tap, name, action) {
  await tap('.thumb.board')
  const ticket = page.locator('.car-handle')
  assert.ok(await ticket.isVisible() && !await page.evaluate(() => clod.game.state.fling.foot.drive.busy))
  assert.equal(await ticket.locator('b').textContent(), action)
  await shot(name + (action === 'Exit' ? '-exit' : '-board'))
  await tap('.thumb.board')
  assert.ok(await ticket.isHidden())
}

/** After a normal jump, a second press on the same control should turn
 * the character over. Read the actual head and hip positions. */
export async function midair({ page, step }, press, touch = false) {
  await step(6)
  const button = page.locator('.thumb.flop')
  if (touch) assert.equal(await button.innerText(), 'Flip')
  else assert.match(await page.locator('.hud').innerText(), /Backflip/)
  await press()
  if (touch) assert.ok(await button.isHidden())
  await step(16)
  assert.ok(await page.evaluate(() => {
    const { head, pelvis } = clod.game.ragdoll.limbs
    return head.body.translation().y < pelvis.body.translation().y
  }), 'the second jump press should flip the player')
  await step(46)
  assert.ok(await page.evaluate(() => clod.game.walker.grounded && clod.game.state.fling.foot && !clod.input.lit().has('Space')))
  if (touch) assert.equal(await button.innerText(), 'Jump')
}
