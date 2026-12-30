// From a keyboard at street level, then between turns of Five flings.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank')
try {
  await page.evaluate(() => {
    bot.clean()
    const { game: g, THREE: T, step, camera } = clod, { life } = g.town, a = life.hoist
    const tick = n => {
      for (let k = 0; k < n; k += 6) {
        const count = Math.min(6, n - k)
        step(count, 1 / 60, false)
        life.draw(count / 60, camera)
      }
    }
    g.play('roam')
    // Reserve the three striking positions. Otherwise a passing pedestrian
    // can occupy Gary's spot and the swing correctly misses the mover.
    for (const { actor } of life.streets.people) actor.leave()
    tick(15)
    const heard = [], play = g.sound.play.bind(g.sound)
    g.sound.play = (name, o) => {
      if (['snap', 'piano', 'crunch'].includes(name) && o?.at && Math.abs(o.at.z - 26) < 1) heard.push(name)
      play(name, o)
    }
    Object.assign(window, { mover: { g, a, tick, T, heard } })
  })
  for (let i = 0; i < 3; i++) {
    await page.evaluate(i => {
      const { g, a, tick, T } = mover
      const { x, z } = a.crew[i], spot = g.walker.find(new T.Vector3(x - .87, .29, z), 1.4)
      if (!spot || Math.hypot(spot.x - x + .87, spot.z - z) > .05) throw Error('no clear footing beside mover ' + i)
      g.walker.start(spot, Math.PI / 2, false)
      g.rig.onFoot(g.walker.pos, Math.PI / 2)
      tick(16)
    }, i)
    await page.keyboard.press('q')
    const result = await page.evaluate(() => {
      const { a, tick } = mover
      tick(33)
      return [a.count, a.tied, a.rig.line.length, a.thing.state]
    })
    assert.deepEqual(result, [2 - i, i < 2, i === 0 ? 6 : 4, 'home'])
  }
  const after = await page.evaluate(() => {
    const { a, g, tick, heard } = mover
    tick(140)
    const { fling } = g.state
    const pieces = a.parts.map(p => [p.t.name, p.t.body.isEnabled(), fling.blame.mine(p.t)])
    const landed = a.rig.strands.instanceMatrix.array.slice()
    tick(1260)
    return { pieces, heard, marked: fling.marks.has('piano'), whole: a.thing.body.isEnabled(),
      bills: fling.claim.lines.filter(l => l.text.includes('Concert grand')).length,
      up: a.crew.every(p => p.actor.up && p.actor.act !== 'haul'),
      settled: a.rig.torn.length > 1 && a.rig.torn.every(p => p.y < .21) &&
        landed.every((v, i) => a.rig.strands.instanceMatrix.array[i] === v) }
  })
  assert.equal(after.pieces.length, 6)
  assert.ok(after.pieces.every(([, solid, mine]) => solid && mine))
  assert.ok(after.up && after.settled && !after.whole && after.marked, JSON.stringify(after))
  assert.equal(after.bills, 1)
  assert.deepEqual(after.heard.slice(0, 3), ['snap', 'piano', 'crunch'])
  console.log('PASS six hands, last grip, impact, one claim and persistent wreckage')
  const result = await page.evaluate(() => {
    const { g, a, tick } = mover
    g.toMenu()
    bot.fling({ mode: 'annual', pull: .2 })
    bot.hit(a.thing)
    tick(150)
    const result = bot.finish()
    if (result.state !== 'claim') throw Error('missing claim')
    g.retry()
    tick(30)
    const kept = g.state.kind === 'aim' && a.thing.state === 'gone' && a.rig.torn.length && a.parts.every(p => p.t.body.isEnabled())
    g.toMenu()
    g.play('roam')
    tick(12)
    return [kept, a.tied, a.thing.body.isEnabled(), a.rig.torn.length, a.rig.line.length, a.parts.every(p => !p.t.body.isEnabled())]
  })
  assert.deepEqual(result, [true, true, true, 0, 8, true])
  const interruption = await page.evaluate(() => {
    const { g, a } = mover, { actor } = a.crew[0]
    actor.thing.loosen()
    a.step(1 / 120)
    actor.down = 16
    a.step(1 / 120)
    a.pose()
    const palms = a.rig.line.length
    // A torso can pull the bolts below the threshold for a hard knock.
    const { block } = a.rig, { fling } = g.state
    fling.crash(g.ragdoll.limbs.chest, block, 2.4)
    a.step(1 / 120)
    return [actor.up, palms, block.state, block.knocked, a.tied, fling.marks.has('piano')]
  })
  assert.deepEqual(interruption, [true, 6, 'loose', false, false, true])
  console.log('PASS no returning grip on the first upright frame and a loose pulley releases the piano')
  assert.deepEqual(errors, [])
  console.log('PASS a second turn keeps the wreckage and a fresh town resets it')
} finally { await browser.close() }
