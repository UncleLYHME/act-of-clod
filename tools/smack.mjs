// A real key or mouse press must produce one visible swing, then either a
// miss or exactly one contact at arm's length. No damage to our own hand.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 960, height: 540 })
try {
  await page.evaluate(() => {
    bot.clean()
    const { game: g, step, THREE, input } = clod
    g.setting({ time: 'day', weather: 'clear' })
    g.play('roam')
    const wait = (n = 1) => step(n, 1 / 60, false)
    wait(10)
    const heard = [], hits = []
    const start = (x, y, z, heading = 0) => {
      g.stroll(new THREE.Vector3(x, y, z), heading, false, () => {})
      wait(44)
      const f = g.state.fling.foot, hit = f.then.smack
      f.then.smack = target => { hits.push({ name: target.thing.name, at: target.at }); hit(target) }
      heard.length = hits.length = 0
    }
    const play = g.sound.play.bind(g.sound)
    g.sound.play = (key, o) => {
      if (['swish', 'slap', 'thud', 'bell'].includes(key)) heard.push(key)
      play(key, o)
    }
    const read = () => ({
      hits, heard, p: g.walker.pos, active: !!g.ragdoll.reach, jumping: !g.walker.grounded,
      hurt: g.state.fling.claim.hurt.size, lines: g.state.fling.claim.lines.map(l => l.text),
    })
    Object.assign(window, { testSwing: { wait, start, read, g, input } })
  })
  const stand = (...where) => page.evaluate(p => testSwing.start(...p), where)
  const after = n => page.evaluate(n => { testSwing.wait(n); return testSwing.read() }, n)
  const press = () => page.keyboard.press('q')
  await stand(-5.9, .32, 38.66)
  await press()
  assert.equal((await after(7)).active, true)
  const far = await after(25)
  assert.deepEqual(far.hits, [])
  assert.ok(far.heard.includes('swish'))
  await stand(-5.9, .32, 37.93, Math.PI)
  await press()
  assert.deepEqual((await after(31)).hits, [])
  await stand(-5.9, .32, 37.93)
  await page.keyboard.down('q')
  assert.equal((await after(8)).hits.length, 0)
  const first = await after(4)
  assert.equal(first.hits[0]?.name, 'Council bin', JSON.stringify(first))
  assert.equal(first.active, true)
  assert.equal(first.hurt, 0)
  const held = await after(47)
  await page.keyboard.up('q')
  assert.equal(held.active, false)
  assert.equal(held.hits.length, 1)
  assert.equal(held.lines.filter(l => l.includes('Council bin')).length, 1)
  assert.ok(await page.evaluate(() => {
    const t = testSwing.g.physics.things.find(t => t.name === 'Council bin' && t.home.p.z === 37)
    return t.state === 'loose' && t.body.translation().z < 36.67
  }), 'bin did not topple')

  await stand(0, 18.28, -90.08)
  await press()
  const bell = await after(42)
  assert.equal(bell.hits[0]?.name, 'Town bell', JSON.stringify(bell))
  await press()
  const again = await after(41)
  assert.equal(again.heard.filter(e => e === 'bell').length, 2)
  assert.equal(again.lines.filter(l => l.includes('Town bell')).length, 1)
  assert.ok(await page.evaluate(() => testSwing.g.town.tower.board.open))
  await stand(5.8, .33, 14.98)
  await page.evaluate(() => testSwing.input.unlock())
  await page.waitForFunction(() => !document.pointerLockElement)
  await page.mouse.click(480, 270)
  await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 4000 })
  assert.equal((await after(27)).hits.length, 0, 'the capture click hit someone')
  await page.mouse.click(480, 270)
  const mouse = await after(33)
  assert.equal(mouse.hits[0]?.name, 'Postbox', JSON.stringify(mouse))
  assert.equal(mouse.hits.length, 1)
  assert.deepEqual(errors, [])
  console.log('PASS', { first: first.hits, mouse: mouse.hits, bell: again.heard, claims: again.lines })
} finally { await browser.close() }
