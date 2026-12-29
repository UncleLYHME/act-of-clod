import assert from 'node:assert/strict'
import test from 'node:test'
import { hubRadius, suspension } from '../src/world/cars/suspension.ts'

for (const truck of [false, true]) {
  test(`all 15 combinations of missing wheels put the ${truck ? 'van' : 'hatch'} on one plane`, () => {
    const [r, track, inset] = truck ? [.38, .902, .68] as const : [.34, .812, .62] as const
    for (let mask = 1; mask < 16; mask++) {
      const wear = Array.from({ length: 4 }, (_, i) => mask & (1 << i) ? 1 : .35)
      const corners = wear.map((v, i) => {
        const { contact, wheel } = suspension(wear, i, truck, r, inset, track)
        const radius = v === 1 ? hubRadius(truck) : r
        return { depth: radius - contact, face: radius - wheel }
      })
      const [a, b, c, d] = corners.map(p => p.depth) as [number, number, number, number]
      assert.ok(Math.abs(a + d - b - c) < 1e-9)
      const slope = (c - a) / (2 * inset)
      for (const [i, p] of corners.entries()) {
        const x = (track - inset) * (i < 2 ? -1 : 1)
        assert.ok(Math.abs(p.face - p.depth - slope * x) < 1e-9)
      }
      if (mask === 1) assert.ok(a < b && b === c && c < d && d === r)
    }
  })
}
