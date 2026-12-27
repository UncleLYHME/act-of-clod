// Walk through every street entrance, then take the same trip from the yard.
import assert from 'node:assert/strict'
import { open } from './browser.mjs'

const { browser, page, errors } = await open('?manual&q=low&blank', { width: 640, height: 360 })
try {
  const streets = await page.evaluate(() => {
    bot.clean()
    return clod.game.town.buildings.flatMap((b, i) => b.spec.base ? [] : [i])
  })
  assert.equal(streets.length, 24)
  for (const [n, index] of streets.entries()) {
    const visits = await page.evaluate(index => {
      const { game, input, step, save } = clod, advance = n => step(n, 1 / 60, false)
      return [false, true].map(backwards => {
        game.toMenu()
        const before = save.lifetime
        game.play('single')
        advance(3)
        const b = game.town.buildings[index], doors = b.shell.doors.map(d => d.thing)
        const front = doors.find(t => /front door$/i.test(t.name)), back = doors.find(t => t.name === 'Back door')
        const [from, to] = backwards ? [back, front] : [front, back]
        const way = to.home.p.clone().sub(from.home.p).setY(0).normalize()
        const start = from.home.p.clone().setY(0.76).addScaledVector(way, -1.12)
        game.stroll(start, Math.atan2(way.x, -way.z), false, () => game.aim())
        const f = game.state.fling, at = game.walker.pos
        const distance = () => at.clone().sub(to.home.p).dot(way)
        const offset = at.distanceTo(start)
        input.press('KeyW')
        for (let n = 0; n < (b.spec.d + 6) * 60 / 3.7 && distance() < 1; n += 10) advance(10)
        input.release('KeyW')
        const open = [front, doors.find(t => t.name === 'Hall door'), back].every(t =>
          t.state === 'home' && t.home.p.distanceTo(t.body.translation()) > 0.4 && !f.claim.touched.has(t.id))
        const result = { building: b.spec.name, backwards, offset, open, beyond: distance(), walking: !!f.foot,
          visits: f.claim.lines.filter(l => l.text.startsWith('Visit · ')).length,
          inspected: save.visits.length, upfront: save.lifetime - before }
        input.press('KeyE')
        input.release('KeyE')
        advance(2)
        return { ...result, settled: save.lifetime - before, total: f.claim.total }
      })
    }, index)
    for (const v of visits) {
      assert.ok(v.open && v.walking && v.offset < 0.6 && v.beyond > 0.65, JSON.stringify(v))
      assert.equal(v.visits, 2, v.building)
      assert.equal(v.inspected, n + 1)
      const fee = n === 23 ? 5000 : (n + 1) % 6 ? 250 : 1000
      assert.equal(v.upfront, v.backwards ? 0 : fee, v.building)
      // Gary's 10% bonus on damage rounds to the nearest $5. Stamps are paid in full at the door.
      assert.equal(v.settled, v.total + Math.round((v.total - v.upfront) * 0.1 / 5) * 5, v.building)
    }
  }
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('act-of-clod.v1')))
  assert.equal(saved.visits.length, 24)
  assert.equal(new Set(saved.inspections).size, 48)
  assert.equal(saved.people.gary.cash, saved.lifetime)
  assert.deepEqual(saved.best, {})
  assert.equal(saved.flings, 0)
  await page.reload()
  await page.waitForFunction('document.documentElement.dataset.ready')
  assert.equal(await page.evaluate(() => clod.game.guide.count), 24)
  assert.equal(await page.evaluate(() => clod.game.guide.inspections.count), 48)
  assert.deepEqual(errors, [])
  console.log(`${2 * streets.length} walks, all three doors opened without being broken or billed`)
} finally { await browser.close() }
