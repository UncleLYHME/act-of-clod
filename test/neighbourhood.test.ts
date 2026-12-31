import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crossing, inRiver, kerb } from '../src/world/city/avenues.ts'
import { gap, lots } from '../src/world/city/blocks.ts'
import { open, posts, visitors } from '../src/world/city/neighbours.ts'
import { schoolZebras, walks } from '../src/world/city/pavements.ts'

test('pavements and forest spurs join the bridgeheads without resting in a lane or in water', () => {
  const { corners } = walks
  const seen = new Set([corners[0]!])
  for (const p of seen) {
    assert.ok(kerb(p.x, p.z) > .3)
    for (const l of p.exits) {
      assert.equal(l.from, p)
      assert.ok(l.length >= .66 && l.to.exits.some(b => b.to === p && b.crossing === l.crossing))
      seen.add(l.to)
      for (let i = 1; i < l.length; i++) {
        const x = p.x + (l.to.x - p.x) * i / l.length, z = p.z + (l.to.z - p.z) * i / l.length
        if (inRiver(x)) assert.ok(crossing(z))
        if (kerb(x, z) < -.1) assert.ok(l.crossing, 'unmarked crossing at ' + [x, z])
      }
    }
  }
  assert.equal(seen.size, corners.length)
  assert.ok(corners.some(c => c.x < 115) && corners.some(c => c.x > 1090))
  for (const { x, z } of schoolZebras) {
    const links = corners.flatMap(c => c.exits.filter(e => e.crossing?.x === x && e.crossing.z === z))
    assert.equal(links.length, 2)
    assert.ok(links.every(l => l.from.x === x && l.to.x === x && (l.from.z - z) * (l.to.z - z) < 0))
  }
})

test('every business and home has floor space for the occupant and a shift', () => {
  assert.equal(posts.length, lots.length + visitors.length)
  for (const [i, lot] of lots.entries()) {
    const post = posts[visitors.length + i]!
    assert.ok(post.stops.length > 0 && open(post, 'day', true))
    assert.equal(post.hours === 'home', lot.use === 'house')
    for (const p of post.stops) assert.ok(gap(lot, p.x, p.z) < -.39, post.name)
  }
  const available = (name: string, night = false, stalls = true) =>
    visitors.some(p => p.name === name && open(p, night ? 'night' : 'day', stalls))
  assert.ok(available('Librarian') && !available('Librarian', true))
  assert.ok(available('Desk officer', true))
  assert.ok(!available('Market shopper', false, false))
})
