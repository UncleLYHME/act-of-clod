import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { facets } from '../src/gfx/facets.ts'

const crate = (x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(1, 2, 0.5, 5, 5, 5).translate(x, y, z)
/** Triangles whose front can be seen from `eye`, as text, so that they can be compared. */
function fronts(list: readonly THREE.BufferGeometry[], eye: THREE.Vector3): string[] {
  const out: string[] = [], [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], t = new THREE.Triangle(), n = new THREE.Vector3()
  for (const g of list) for (let i = 0; i < (g.index?.count ?? 0); i += 3) {
    const p = g.getAttribute('position'), [i0, i1, i2] = [0, 1, 2].map((k) => g.index?.getX(i + k) ?? 0)
    t.set(a.fromBufferAttribute(p, i0 ?? 0), b.fromBufferAttribute(p, i1 ?? 0), c.fromBufferAttribute(p, i2 ?? 0)).getNormal(n)
    if (n.dot(eye) - n.dot(a) > 1e-4) out.push([a, b, c].flatMap((v) => v.toArray()).map((v) => v.toFixed(3)).join())
  }
  return out.sort()
}

test('taking a shape apart loses nothing that can be seen, and leaves most of the backs out', () => {
  const whole = mergeGeometries([crate(0, 0, 0), crate(4, 1, -3), crate(-3, 5, 2), new THREE.SphereGeometry(1, 8, 6)]), parts = facets(whole)
  assert.equal(parts.reduce((n, f) => n + (f.geometry.index?.count ?? 0), 0), whole.index?.count)
  for (const at of [[0, 1, 20], [20, 1, 0], [-9, 30, -9], [0.6, 0, 0.4], [1.5, 2, -1]] as const) {
    const eye = new THREE.Vector3(...at), kept = parts.filter(({ way, from }) => !way || eye.x * way[0] + eye.y * way[1] + eye.z * way[2] > from)
    assert.deepEqual(fronts(kept.map((f) => f.geometry), eye), fronts([whole], eye), `from ${at}`)
  }
  assert.equal(parts.filter(({ way, from }) => !way || 20 * way[0] + 40 * way[1] + 20 * way[2] > from).length, 4, 'three of the six sides face away')
})
