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
        const leaves = [front, doors.find(t => t.name === 'Hall door'), back]
        const opened = new Set(), held = new Set(), returned = new Set()
        input.press('KeyW')
        for (let n = 0; n < (b.spec.d + 6) * 60 / 3.7 + 3 * 42 && distance() < 2.6; n += 3) {
          advance(3)
          const { active, press } = game.town.doors.handles
          if (active && press > .25 && game.ragdoll.reach?.curl > .95) held.add(active)
          for (const t of leaves) if (t.home.p.distanceTo(t.body.translation()) > .4) opened.add(t)
        }
        input.release('KeyW')
        // A passing shopper can interrupt the return spring.
        for (let n = 0; n < 360 && leaves.some(t => t.stirred); n += 10) advance(10)
        for (const t of leaves) if (!t.stirred && t.home.p.distanceTo(t.body.translation()) < .001) returned.add(t)
        const open = leaves.every(t => held.has(t) && opened.has(t) && t.state === 'home' && !f.claim.touched.has(t.id))
        const result = { building: b.spec.name, backwards, offset, open, held: held.size, opened: opened.size, shut: returned.size, beyond: distance(), walking: !!f.foot,
          visits: f.claim.lines.filter(l => l.text.startsWith('Visit · ')).length,
          inspected: save.visits.length, upfront: save.lifetime - before }
        input.press('KeyE')
        input.release('KeyE')
        advance(2)
        return { ...result, settled: save.lifetime - before, total: f.claim.total }
      })
    }, index)
    for (const v of visits) {
      assert.ok(v.open && v.shut === 3 && v.walking && v.offset < 0.6 && v.beyond > 0.65, JSON.stringify(v))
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
  console.log(`${2 * streets.length} walks, all three handles pressed, doors opened and latched without damage or charges`)

  // A chase can end in the doorway while the visitor is upstairs. Keep
  // both bodies solid and use the same walking controls to get past.
  for (const [kind, back, entering, smashed = false] of [
    ['motorist', true, false], ['motorist', false, true], ['goose', true, true], ['goose', false, false],
    ['motorist', true, false, true], ['goose', false, false, true],
  ]) {
    const result = await page.evaluate(({ kind, back, entering, smashed }) => {
      const { game, step, input, THREE } = clod, run = n => step(n, 1 / 60, false)
      game.town.life.wild = false
      game.toMenu()
      game.play('single')
      run(3)
      const { buildings, grudges } = game.town
      const block = buildings.find(b => b.spec.name === (back ? 'Flatpack Court' : '2 Excess Avenue'))
      const door = block.shell.doors.find(d => d.outside && (d.thing.name === 'Back door') === back).thing
      const forward = new THREE.Vector3(0, 0, entering ? -1 : 1).applyQuaternion(door.home.q)
      const at = z => door.home.p.clone().setY(.8).addScaledVector(forward, z)
      game.stroll(at(-2.5), Math.atan2(forward.x, -forward.z), false, () => {})
      run(4)
      const f = game.state.fling, p = game.walker.pos
      if (smashed) game.town.doors.splinter(door, forward, game.particles, game.sound)
      grudges.provoke(at(.44), kind)
      const other = grudges.pool.find(g => g.active && g.goose === (kind === 'goose'))
      if (entering) other.left = 0
      else other.time = 14
      run(5)
      let gap = Infinity, overlap = 0
      const beyond = () => p.clone().sub(door.home.p).dot(forward)
      input.press('KeyW')
      try {
        for (let n = 0; n < 120 && f.foot && beyond() < 1.2; n++) {
          run(1)
          const q = other.thing.body.translation()
          gap = Math.min(gap, Math.hypot(p.x - q.x, p.z - q.z))
          const hit = !smashed && door.colliders[0].contactCollider(other.thing.colliders[0], .1)
          if (hit) overlap = Math.max(overlap, -hit.distance)
        }
      } finally { input.release('KeyW') }
      return { kind, back, entering, smashed, gap, overlap, beyond: beyond(), standing: !!f.foot && other.thing.state === 'home',
        open: smashed ? door.state === 'gone' : door.stirred && door.state === 'home' && !f.claim.touched.has(door.id) }
    }, { kind, back, entering, smashed })
    assert.ok(result.beyond >= 1.2 && result.standing && result.open && result.gap > .7 && !result.overlap, JSON.stringify(result))
    console.log('Clear passage', result)
  }
  assert.deepEqual(errors, [])
} finally { await browser.close() }
