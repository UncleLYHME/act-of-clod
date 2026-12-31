import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { Batch, type Detail } from '../src/gfx/batch.ts'
import { bounds } from '../src/gfx/bounds.ts'
import { Kit } from '../src/gfx/kit.ts'
import type { Roll } from '../src/gfx/roll.ts'
import { LOOK } from '../src/gfx/surface.ts'
import { build, TIERS } from '../src/gfx/tier.ts'
import { doorLeaf } from '../src/world/joinery.ts'
import { plainPiece, plainSides } from './plain.ts'

/** As in `kit.ts`. */
const VIEWS: readonly Detail[] = [{ long: 0.12, wide: 0.04, flat: 0.035 }, { long: 0.7, wide: 0.14, flat: 0.08 }, { long: 1.2, wide: 0.4, flat: 0.17 }]
const FLOORS = 3

interface Side { id: number; way: readonly number[] | null; from: number }
interface Inside { mesh: Roll; bundles: Map<string, { views: readonly (readonly Side[])[]; members: number[]; block: number; view: number }> }
interface Shape { triangles: string[]; box: string; ball: string }

/** A bit of wall with a window, trimmings, and something round, crooked, thin, tiny or without an index in it. */
function wall(n: number): Batch {
  const b = new Batch()
  b.at(n * 3.1, 0, -n * 2, n % 4 * Math.PI / 2, () => b.inside(n, () => {
    b.box(3, 3, 0.3, 0, 1.5, 0, 0xb5563c, LOOK.brick)
    for (let i = 0; i < 12; i++) b.box(0.9, 0.05, 0.16, i * 0.2 - 1, 0.4 + i * 0.2, 0.2, 0xeeeeee)
    b.box(1.2, 0.9, 0.03, 0, 1.6, 0.18, 0x88aacc, LOOK.gloss, 0)
    b.box(0.5, 0.5, 0.03, -0.6, 2, 0.2, 0xcc8844, LOOK.paint, 0.01)
    b.cyl(0.1, 0.12, 2.6, 1.3, 1.4, 0.3, 0x335544, LOOK.metal)
    b.ball(0.05, 0.4, 1.2, 0.3, 0xd8b040)
    b.gem(0.5, 1, -1, 2.4, 0.5, 0x447744, LOOK.matte, { rx: 0.4, s: [1, 0.7, 1.3] })
    b.box(1, 0.2, 0.4, 0.3, 2.9, 0.4, 0x773322, LOOK.wood, 0.04, { rz: 0.3, s: 1.1 })
    b.pipe([[0, 0, 0.3], [0.2, 1, 0.4], [0, 2, 0.3]], 0.04, 0x222222)
    b.put(new THREE.PlaneGeometry(1, 1).toNonIndexed(), 0xffffff, LOOK.paint, 0, 1, 0.5)
  }))
  return b
}

/** What an instance looks like where it is, one line for each triangle. */
function shapeOf(mesh: Roll, id: number): Shape {
  const shape = mesh.getGeometryIdAt(id), { start = 0, count = 0 } = mesh.getGeometryRangeAt(shape) ?? {}, M = new THREE.Matrix4()
  mesh.getMatrixAt(id, M)
  return { triangles: triangles(mesh.geometry, start, count, M), ...limits(mesh.getBoundingBoxAt(shape, new THREE.Box3()), mesh.getBoundingSphereAt(shape, new THREE.Sphere())) }
}
const limits = (box: THREE.Box3 | null, ball: THREE.Sphere | null): Omit<Shape, 'triangles'> => ({ box: [...box?.min ?? [], ...box?.max ?? []].join(), ball: [...ball?.center ?? [], ball?.radius].join() })
function triangles(g: THREE.BufferGeometry, start: number, count: number, at: THREE.Matrix4): string[] {
  const out: string[] = [], P = new THREE.Vector3(), { position, normal, color, aLook } = g.attributes
  assert.ok(position && normal && color && aLook)
  for (let i = start; i < start + count; i += 3) out.push([0, 1, 2].map((k) => {
    const v = g.index?.array[i + k] ?? i + k
    return [...P.fromBufferAttribute(position, v).applyMatrix4(at).toArray(), ...[normal, color, aLook].flatMap((a) => [...a.array.slice(v * 4, v * 4 + 4)])].join()
  }).join(' | '))
  return out
}
const plainShape = (g: THREE.BufferGeometry): Shape => {
  const { boundingBox, boundingSphere } = bounds(g)
  return { triangles: triangles(g, 0, g.index?.count ?? g.getAttribute('position').count, new THREE.Matrix4()), ...limits(boundingBox, boundingSphere) }
}

/** How often the corners that are used for something are interrupted by others. */
function gaps(mesh: Roll, id: number): number {
  const { start = 0, count = 0 } = mesh.getGeometryRangeAt(mesh.getGeometryIdAt(id)) ?? {}, used = [...new Set(mesh.geometry.index?.array.slice(start, start + count))].sort((a, b) => a - b)
  return used.filter((v, i) => i > 0 && v !== (used[i - 1] ?? 0) + 1).length
}

async function kitOf(pieces: number): Promise<{ kit: Kit; inside: Inside }> {
  const kit = new Kit(false)
  for (let i = 0; i < pieces; i++) {
    // one in five is not part of anything
    kit.group = i % 5 === 4 ? null : { key: `floor ${i % FLOORS}`, out: [0, 1], ends: [[1, 0]], top: i % FLOORS === 0, middle: false }
    kit.one(wall(i))
  }
  kit.group = null
  kit.of('crate', (b) => { b.box(1, 1, 1, 0, 0, 0, 0x996633, LOOK.wood) }, [4, 0.5, 9], 0.3)
  await kit.finish(new THREE.Scene())
  return { kit, inside: kit as unknown as Inside }
}

for (const coarse of [false, true]) test(`a wall made of lists of corners is the same wall as one with corners of its own${coarse ? ', on a phone' : ''}`, async () => {
  build.coarse = coarse
  try {
    const pieces = 17, { inside: { mesh, bundles } } = await kitOf(pieces), plain = Array.from({ length: pieces }, (_, i) => plainPiece(wall(i), VIEWS))
    plain.forEach(([near], i) => { assert.deepEqual(shapeOf(mesh, i), plainShape(near ?? assert.fail()), `piece ${i}`) })
    assert.equal(bundles.size, FLOORS)
    let sides = 0, crooked = 0
    for (const [key, { views, members }] of bundles) views.forEach((view, k) => {
      // Packed faces follow the neighbours they can draw with. Match
      // each side by its direction before comparing every triangle.
      const bySide = (a: Pick<Side, 'way'>, b: Pick<Side, 'way'>) => String(a.way).localeCompare(String(b.way))
      const want = plainSides(members.map((i) => plain[i]?.[k] ?? assert.fail())).sort(bySide)
      assert.deepEqual([...view].sort(bySide).map(({ id, way, from }) => ({ way, from: from + 0, ...shapeOf(mesh, id) })), want.map(({ geometry, way, from }) => ({ way, from: from + 0, ...plainShape(geometry) })), `${key}, view ${k}`)
      // and each side is drawn from corners that lie next to each other, however little of the bundle is left in this view
      for (const { id, way } of view) if (way) assert.equal(gaps(mesh, id), 0, `${key}, view ${k}, ${way}`)
      sides += view.length
      crooked += view.filter((s) => !s.way).length
    })
    assert.ok(sides > crooked && crooked > 0, 'both kinds of side')
    // the point of it all: nothing has its corners twice
    const corners = plain.reduce((n, [near]) => n + (near?.getAttribute('position').count ?? 0), 0)
    assert.ok(mesh.geometry.getAttribute('position').count < corners + 200, `${mesh.geometry.getAttribute('position').count} corners for ${corners}`)
    assert.equal(mesh.unusedVertexCount + mesh.unusedIndexCount, 0, 'room for exactly what is in it')
  } finally { build.coarse = false }
})

test('a wall looks the same in one piece and in pieces, and goes back together', async () => {
  const { kit, inside: { mesh, bundles } } = await kitOf(17), [bundle] = bundles.values()
  assert.ok(bundle)
  const { members: [first = -1] } = bundle, eye = new THREE.Vector3(0, 2, 6), all = [...Array(mesh.instanceCount).keys()]
  const lists = mesh as unknown as Record<'camera' | 'sun', { at: Int32Array }>, seen = (who: 'camera' | 'sun'): number[] => all.filter((id) => (lists[who].at[id] ?? -1) >= 0)
  const picture = (ids: readonly number[]): string[] => ids.flatMap((id) => shapeOf(mesh, id).triangles).sort()
  // from close by, with every side turned this way
  kit.view(eye)
  for (const b of bundles.values()) assert.equal(b.view, 0)
  const whole = { camera: seen('camera'), sun: seen('sun') }, every = [...bundles.values()].flatMap((b) => b.views[0]?.map((s) => s.id) ?? []), loose = all.slice(0, 18).filter((i) => ![...bundles.values()].some((b) => b.members.includes(i)))
  assert.deepEqual(picture([...every, ...loose]), picture(all.slice(0, 18)), 'nothing more and nothing less than its pieces')
  assert.deepEqual(whole.sun, [...loose, ...every].sort((a, b) => a - b), 'the sun gets all sides')
  assert.ok(whole.camera.every((id) => whole.sun.includes(id)) && whole.camera.length < whole.sun.length, 'the camera only those in front of it')
  const apart = (without: number[]): void => { for (const who of ['camera', 'sun'] as const) assert.deepEqual(seen(who).filter((id) => bundle.members.includes(id) || id === bundle.block || bundle.views.flat().some((s) => s.id === id)), bundle.members.filter((i) => !without.includes(i)), who) }
  kit.place(first, new THREE.Vector3(1, 2, 3), new THREE.Quaternion())
  apart([])
  kit.show(first, false)
  apart([first])
  assert.equal(kit.tally().whole, FLOORS - 1)
  kit.home(first)
  assert.deepEqual({ camera: seen('camera'), sun: seen('sun') }, whole)
  // a phone gives the sun plain blocks, and from far away there is less to see
  kit.care = { sharp: 10, fussy: false }
  kit.view(eye.set(0, 2, 200))
  assert.deepEqual(seen('sun'), [...loose, ...[...bundles.values()].map((b) => b.block)].sort((a, b) => a - b))
  assert.ok(picture(seen('camera')).length < picture([...every, ...loose]).length)
  for (const b of bundles.values()) assert.equal(b.view, 3)
})

test('a gap splits a draw, without bridging a hidden face, a moving piece or a different floor', async () => {
  const { kit, inside: { mesh, bundles } } = await kitOf(17)
  const eye = new THREE.OrthographicCamera(-100, 100, 100, -100, .1, 300)
  eye.position.z = 80
  eye.updateMatrixWorld()
  kit.view(new THREE.Vector3(0, 2, 6))
  const draw = mesh as unknown as {
    _multiDrawCount: number; _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array
    _indirectTexture: { image: { data: Uint32Array } }
  }
  const check = (expected: number[][]) => {
    mesh.onBeforeRender(null, null, eye)
    const got: number[][] = []
    for (let i = 0; i < draw._multiDrawCount; i++) {
      got.push([draw._indirectTexture.image.data[i]!, draw._multiDrawStarts[i]!, draw._multiDrawCounts[i]!])
    }
    const want = expected.map(ids => {
      const ranges = ids.map(id => mesh.getGeometryRangeAt(mesh.getGeometryIdAt(id))!)
      return [ids[0]!, ranges[0]!.start * mesh.geometry.index!.array.BYTES_PER_ELEMENT, ranges.reduce((sum, r) => sum + r.count, 0)]
    })
    assert.deepEqual(got.sort(), want.sort())
  }
  const [floor, other] = [...bundles.values()].map(b => b.views[0]!.map(f => f.id))
  assert.ok(floor && floor.length > 3 && other)
  for (let id = 0; id < mesh.instanceCount; id++) mesh.setVisibleAt(id, false)
  // Make the visibility list run in a different order from the index buffer.
  const loose = 4, gap = floor[1]!
  for (const id of [...floor, loose, ...other].reverse()) mesh.setVisibleAt(id, true)
  check([floor, [loose], other])
  mesh.setVisibleAt(gap, false)
  check([floor.slice(0, 1), floor.slice(2), [loose], other])
  mesh.setVisibleAt(gap, true)
  check([floor, [loose], other])
})

test('distant stock shares its geometry, sharpens on a camera cut and follows a moving body', async () => {
  const kit = new Kit(false)
  const build = (b: Batch) => { for (let i = 0; i < 4; i++) b.ball(0.12, 0, i * 0.25, 0, 0xaf4a3a) }
  const a = kit.of('balls', build, [0, 1, 0], 0, true)
  const b = kit.of('balls', () => assert.fail('stock should be shared'), [90, 1, 0], 0, true)
  await kit.finish(new THREE.Scene())
  const { mesh } = kit as unknown as Inside
  const { camera, sun } = mesh as unknown as Record<'camera' | 'sun', { count: Int32Array }>
  const eye = new THREE.Vector3(0, 1, 0)
  kit.view(eye)
  const full = camera.count[a]!, draft = camera.count[b]!
  assert.ok(draft > 0 && draft < full * 0.55)
  assert.deepEqual([sun.count[a], sun.count[b]], [full, draft])
  kit.view(eye.setX(90))
  assert.deepEqual([camera.count[a], camera.count[b]], [draft, full])
  kit.place(a, eye, new THREE.Quaternion())
  for (let n = 0; n < 8; n++) kit.view(eye)
  assert.equal(camera.count[a], full)
  kit.home(a)
  for (let n = 0; n < 8; n++) kit.view(eye)
  assert.equal(camera.count[a], draft)
})

test('distant doors retain their size and panels without paying for every fitting', async () => {
  const kit = new Kit(false), leaf = (b: Batch) => doorLeaf(b, 1.2, 2.19, 0, false)
  const near = kit.of('door', leaf, [0, 1, 0], 0, b => doorLeaf(b, 1.2, 2.19, 0, false, true))
  const far = kit.of('door', leaf, [0, 1, -60], 0, () => assert.fail('unnecessary second door'))
  await kit.finish(new THREE.Scene())
  const { mesh } = kit as unknown as Inside, { camera, sun } = mesh as unknown as Record<'camera' | 'sun', { count: Int32Array }>
  const eye = new THREE.Vector3(0, 1, 0)
  kit.view(eye)
  const full = camera.count[near]!, simple = camera.count[far]!
  assert.ok(simple < full / 3 && simple >= 3 * 12 * 3)
  assert.deepEqual([sun.count[near], sun.count[far]], [full, simple])
  kit.view(eye.setZ(-60))
  assert.deepEqual([camera.count[near], camera.count[far]], [simple, full])
  assert.deepEqual([sun.count[near], sun.count[far]], [simple, full])
})

test('across town, draw the trees and the building without the weeds or the furniture inside', async () => {
  const kit = new Kit(false), at = [0, 0, 90] as const
  const box = (b: Batch) => b.box(.6, .6, .6, 0, 0, 0, 0xe6ce97)
  const leaves = kit.of('leaves', box, at, 0, true, 'ground')
  const chair = kit.of('stock', box, at, 0, box, 'room')
  const tree = kit.of('fir', b => b.box(2, 8, 2, 0, 4, 0, 0x548039), at, 0, box, 'street')
  const wall = kit.of('house', box, at, 0, box)
  const sign = kit.of('post', box, [0, 0, 240], 0, false, 'street')
  await kit.finish(new THREE.Scene())
  const { mesh } = kit as unknown as Inside
  const eye = new THREE.Vector3()
  const picture = () => {
    kit.view(eye)
    return [leaves, chair, tree, wall, sign].map(i => mesh.getVisibleAt(i))
  }
  kit.care = TIERS.low
  assert.deepEqual(picture(), [false, false, true, true, false])
  // A quality change at a stationary camera applies immediately.
  kit.care = TIERS.high
  assert.deepEqual(picture(), [true, true, true, true, false])
  kit.care = TIERS.low
  kit.show(leaves, false)
  kit.hide(chair, true)
  eye.z = 86
  assert.deepEqual(picture(), [false, false, true, true, false])
  kit.hide(chair, false)
  assert.ok(mesh.getVisibleAt(chair))
  eye.z = 0
  picture()
  kit.show(leaves, true)
  assert.ok(!mesh.getVisibleAt(leaves))
  kit.place(chair, eye, new THREE.Quaternion())
  assert.ok(mesh.getVisibleAt(chair), 'the chair was thrown into view between camera updates')
  kit.place(chair, new THREE.Vector3(0, 0, 57), new THREE.Quaternion())
  assert.ok(mesh.getVisibleAt(chair), 'thrown furniture in the street can still be seen beyond the room limit')
  kit.home(chair)
  assert.ok(!mesh.getVisibleAt(chair))
  eye.z = 35
  assert.ok(!picture()[1], 'back in the room')
  kit.place(chair, new THREE.Vector3(0, 0, 90.00001), new THREE.Quaternion())
  assert.ok(!mesh.getVisibleAt(chair), 'a physics sync at home leaves the room limit in effect')
  eye.z = 239
  assert.ok(picture()[4])
})
