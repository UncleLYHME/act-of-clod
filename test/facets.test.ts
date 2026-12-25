import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { extent, facets, facing, together } from '../src/gfx/facets.ts'

const crate = (x: number, y: number, z: number): THREE.BufferGeometry => new THREE.BoxGeometry(1, 2, 0.5, 5, 5, 5).translate(x, y, z)
/** Triangles whose front can be seen from `eye`, as text, so that they can be compared. */
function fronts(g: THREE.BufferGeometry, lists: readonly ArrayLike<number>[], eye: THREE.Vector3): string[] {
  const out: string[] = [], [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], t = new THREE.Triangle(), n = new THREE.Vector3()
  const p = g.getAttribute('position')
  for (const list of lists) for (let i = 0; i < list.length; i += 3) {
    const [i0, i1, i2] = [list[i], list[i + 1], list[i + 2]]
    t.set(a.fromBufferAttribute(p, i0 ?? 0), b.fromBufferAttribute(p, i1 ?? 0), c.fromBufferAttribute(p, i2 ?? 0)).getNormal(n)
    if (n.dot(eye) - n.dot(a) > 1e-4) out.push([a, b, c].flatMap((v) => v.toArray()).map((v) => v.toFixed(3)).join())
  }
  return out.sort()
}

test('taking a shape apart loses nothing that can be seen, and leaves most of the backs out', () => {
  const whole = mergeGeometries([crate(0, 0, 0), crate(4, 1, -3), crate(-3, 5, 2), new THREE.SphereGeometry(1, 8, 6)]), list = Uint32Array.from(whole.index?.array ?? [])
  const place = whole.getAttribute('position').array as Float32Array, parts = facets(list, facing(whole.getAttribute('normal')), new Int32Array(list.length)).map((f) => ({ ...f, ...extent(f, place) }))
  assert.equal(parts.reduce((n, f) => n + f.corners.length, 0), list.length)
  for (const at of [[0, 1, 20], [20, 1, 0], [-9, 30, -9], [0.6, 0, 0.4], [1.5, 2, -1]] as const) {
    const eye = new THREE.Vector3(...at), kept = parts.filter(({ way, from }) => !way || eye.x * way[0] + eye.y * way[1] + eye.z * way[2] > from)
    assert.deepEqual(fronts(whole, kept.map((f) => f.corners), eye), fronts(whole, [list], eye), `from ${at}`)
  }
  assert.equal(parts.filter(({ way, from }) => !way || 20 * way[0] + 40 * way[1] + 20 * way[2] > from).length, 4, 'three of the six sides face away')
})

test('corners that are drawn together lie together, whatever they are drawn for', () => {
  const crates = Array.from({ length: 9 }, (_, i) => crate(i * 3, 0, 0)), whole = mergeGeometries([...crates, new THREE.SphereGeometry(1, 8, 6)]), looks = facing(whole.getAttribute('normal')), n = looks.length, each = n - new THREE.SphereGeometry(1, 8, 6).getAttribute('position').count
  // from further away every other crate is gone, and then all but one
  const list = [...whole.index?.array ?? []], views = [1, 2, 9].map((step) => {
    const left = Uint32Array.from(list.filter((_, i) => { const v = list[i - (i % 3)] ?? 0; return v >= each || Math.floor(v / (each / 9)) % step === 0 }))
    return facets(left, looks, new Int32Array(left.length))
  }), to = together(views, n)
  assert.deepEqual([...to].sort((a, b) => a - b), [...Array(n).keys()], 'everybody has a place of their own')
  for (const [k, view] of views.entries()) for (const { corners, way } of view) {
    const places = [...new Set([...corners].map((v) => to[v] ?? -1))].sort((a, b) => a - b), gaps = places.filter((p, i) => i > 0 && p !== (places[i - 1] ?? 0) + 1).length
    if (way) assert.equal(gaps, 0, `view ${k}, ${way}`)
    else assert.ok(gaps <= 6, `view ${k}: the rest is in ${gaps + 1} runs`)
  }
})
