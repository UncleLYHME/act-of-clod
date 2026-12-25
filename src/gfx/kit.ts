import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Batch, type Detail } from './batch.ts'
import { bounds } from './bounds.ts'
import { facets, type Facet } from './facets.ts'
import { Roll } from './roll.ts'
import { surface } from './surface.ts'
import { build } from './tier.ts'

const EDGE = 0.12
/** From closer than this, see everything. */
const NEXT_DOOR = 22
/** Nobody can make out the shadow of a windowsill from further than this. */
const SHADE = 38
/** Bundles closer than this are looked at in every frame, the others once in so many. */
const CLOSE = 40, LAP = 4
/** How a bundle is drawn from further and further away: from what share of `sharp`, and what is left out. A pixel is about as wide as `flat`. */
const VIEWS: readonly (Detail & { from: number })[] = [
  { from: 0.43, long: 0.12, wide: 0.04, flat: 0.035 }, { from: 1, long: 0.7, wide: 0.14, flat: 0.08 }, { from: 2.1, long: 1.2, wide: 0.4, flat: 0.17 },
]
/** The view for shadows with trimmings. */
const FAR = 2
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), C = new THREE.Color(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), BACK = new THREE.Matrix4(), S = new THREE.Vector3()

interface Item {
  geo: number
  at: THREE.Matrix4
  /** Meant to be seen. */
  on: boolean
  /** Has not been moved. */
  home: boolean
  /** Not worth drawing from here. */
  hidden: boolean
  bundle: Bundle | null
}
/** Half a floor of a building. `out` is the way its windows face, `ends` the ways its other sides do. */
export interface Group {
  key: string
  out: readonly [x: number, z: number]
  ends: readonly (readonly [x: number, z: number])[]
  /** Never hidden behind the rest of its building. */
  top: boolean
  /** Seen from both sides, so only ever simplified. */
  middle: boolean
}
/** What there is of a bundle that looks one way. */
interface Side extends Omit<Facet, 'geometry'> { id: number; seen: boolean }
/** Pieces that are drawn as one for as long as none of them has gone anywhere. */
interface Bundle {
  group: Group
  box: THREE.Box3
  /** The ways to draw it: everything, and then `VIEWS`. */
  views: readonly (readonly Side[])[]
  /** As a plain block, for shadows. */
  block: number
  /** Which of the views the camera gets. -1 is none of them. */
  view: number
  /** Too far for a shadow with trimmings. */
  away: boolean
  /** Metres from the camera, last time anybody looked. */
  far: number
  members: number[]
  /** How many of them have. */
  astray: number
}

/**
 * Hundreds of separate pieces, one draw call. Unlike `Batch`, every piece can still be moved or hidden,
 * which is what a building needs if it is ever going to fall over.
 */
/** Millions of corners, and nobody asks for them twice. */
function empty(this: THREE.BufferAttribute): void {
  this.array = this.array.slice(0, 0)
}

export class Kit {
  /** Pieces added with `one` while this is set are drawn as a single piece until something happens to one of them. */
  group: Group | null = null
  /** Metres beyond which only the larger parts are drawn. The other views follow from it. */
  sharp = 130
  /** Shadows of every last window sill, or of plain blocks. */
  private fussy = true
  /** In a row, and what was decided about them last time. */
  private readonly order: Bundle[] = []
  private readonly was = new THREE.Vector3(Infinity, 0, 0)
  private stale = true
  private still = 0
  private turn = 0
  private readonly geos: THREE.BufferGeometry[] = []
  private readonly outlines = new Map<number, readonly THREE.BufferGeometry[]>()
  private readonly items: Item[] = []
  private readonly shared = new Map<string, number>()
  private readonly bundles = new Map<string, Bundle>()
  private mesh: Roll | null = null
  private readonly cracks: boolean

  constructor(cracks: boolean) {
    this.cracks = cracks
  }

  /** A one-off piece whose geometry is already in world space. */
  one(b: Batch): number {
    if (this.group) this.outlines.set(this.items.length, VIEWS.map((v) => b.outline(v)))
    this.geos.push(b.bake())
    let bundle: Bundle | null = null
    if (this.group) {
      bundle = this.bundles.get(this.group.key) ?? { group: this.group, box: new THREE.Box3(), views: [], block: -1, view: 0, away: false, far: 0, members: [], astray: 0 }
      this.bundles.set(this.group.key, bundle)
      bundle.members.push(this.items.length)
    }
    return this.items.push({ geo: this.geos.length - 1, at: new THREE.Matrix4(), on: true, home: true, hidden: false, bundle }) - 1
  }
  /** One more of something. The geometry is built the first time only. */
  of(key: string, build: (b: Batch) => void, at: readonly [number, number, number], ry = 0): number {
    let geo = this.shared.get(key)
    if (geo === undefined) {
      const b = new Batch()
      build(b)
      geo = this.geos.push(b.bake()) - 1
      this.shared.set(key, geo)
    }
    return this.items.push({ geo, at: new THREE.Matrix4().makeRotationY(ry).setPosition(...at), on: true, home: true, hidden: false, bundle: null }) - 1
  }

  /** `told` hears how far along it is, 0 to 1. */
  async finish(scene: THREE.Scene, told: (done: number) => Promise<void> = async () => {}): Promise<void> {
    const pieces = (list: readonly THREE.BufferGeometry[]): Facet[] => facets(together(list))
    const whole: { bundle: Bundle; views: Facet[][] }[] = []
    for (const bundle of this.bundles.values()) {
      await told((whole.length / this.bundles.size) * 0.8)
      whole.push({ bundle, views: [pieces(bundle.members.flatMap((i) => this.geos[this.items[i]?.geo ?? -1] ?? [])), ...VIEWS.map((_, k) => pieces(bundle.members.flatMap((i) => this.outlines.get(i)?.[k] ?? [])))] })
    }
    await told(0.8)
    const sides = whole.flatMap((w) => w.views.flat()), block = new Batch().box(1, 1, 1, 0, 0, 0, 0xffffff, undefined, 0).bake()
    let verts = 0, index = 0
    for (const g of [...this.geos, ...sides.map((f) => f.geometry), block]) {
      verts += g.getAttribute('position').count
      index += g.index?.count ?? 0
    }
    const mesh = new Roll(this.items.length + whole.length + sides.length, verts, index, surface(this.cracks))
    const ids = this.geos.map((g) => mesh.addGeometry(bounds(g)))
    for (const it of this.items) mesh.setMatrixAt(mesh.addInstance(ids[it.geo] ?? 0), it.at)
    const plain = mesh.addGeometry(bounds(block))
    for (const [i, { bundle, views }] of whole.entries()) {
      await told(0.85 + (i / whole.length) * 0.15)
      bundle.views = views.map((list) => list.map(({ geometry, way, from }): Side => {
        const id = mesh.addInstance(mesh.addGeometry(bounds(geometry)))
        mesh.setMatrixAt(id, M.identity())
        if (geometry.boundingBox) bundle.box.union(geometry.boundingBox)
        geometry.dispose()
        return { id, way, from, seen: true }
      }))
      bundle.block = mesh.addInstance(plain)
      // just inside the walls, or they would stand in their own shade
      mesh.setMatrixAt(bundle.block, M.compose(bundle.box.getCenter(V), Q, bundle.box.getSize(S).subScalar(EDGE * 2)))
    }
    this.outlines.clear()
    for (const g of this.geos) g.dispose()
    this.geos.length = 0
    mesh.nearest = this.bundles.size > 0
    mesh.castShadow = mesh.receiveShadow = true
    this.mesh = mesh
    this.items.forEach((_, i) => { this.look(i) })
    // measured while the corners are still here: once the graphics chip has them, the copy in memory goes
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
    if (!build.keep) for (const a of [...Object.values(mesh.geometry.attributes), mesh.geometry.index]) if (a instanceof THREE.BufferAttribute) a.onUpload(empty)
    this.order.push(...this.bundles.values())
    for (const b of this.order) this.wrap(b)
    scene.add(mesh)
  }
  /** How much trouble to go to. */
  set care({ sharp, fussy }: { sharp: number; fussy: boolean }) {
    this.sharp = sharp
    this.fussy = fussy
    this.stale = true
  }
  set shadows(on: boolean) {
    if (this.mesh) this.mesh.castShadow = on
  }

  /** Decide how much of everything can be seen from here. What is far away can wait its turn, unless somebody has cut to another camera. */
  view(eye: THREE.Vector3): void {
    const { order, was } = this, step = was.distanceToSquared(eye), all = this.stale || step > 9
    this.still = step > 1e-4 ? 0 : this.still + 1
    if (!all && this.still > LAP) return
    was.copy(eye)
    this.turn = (this.turn + 1) % LAP
    for (let i = 0; i < order.length; i++) {
      const b = order[i]
      if (!b || !(all || b.far < CLOSE || i % LAP === this.turn)) continue
      const { view, away } = b
      if (this.judge(b, eye) || b.view !== view || b.away !== away || this.stale) this.wrap(b)
    }
    this.stale = false
  }
  /** True if it shows a different side. */
  private judge(b: Bundle, eye: THREE.Vector3): boolean {
    const far = b.far = b.box.distanceToPoint(eye), { out, ends, top } = b.group
    if (far > NEXT_DOOR && !top && !past(b.box, out, eye) && !ends.some((e) => past(b.box, e, eye))) {
      b.view = b.group.middle ? Math.max(FAR, this.level(far)) : -1
      if (b.view < 0) return false
    } else b.view = this.level(far)
    b.away = far > SHADE
    let turned = false
    for (const s of b.views[b.view] ?? []) {
      const seen = !s.way || eye.x * s.way[0] + eye.y * s.way[1] + eye.z * s.way[2] > s.from
      if (seen === s.seen) continue
      s.seen = seen
      turned = true
    }
    return turned
  }
  private level(far: number): number {
    let n = 0
    for (const v of VIEWS) if (far > v.from * this.sharp) n++
    return n
  }
  /** Show the right version of a bundle to the camera, and to the sun. */
  private wrap(b: Bundle): void {
    const { mesh } = this, whole = b.astray === 0, plain = !this.fussy || b.view < 0, camera = whole ? b.view : -1, sun = !whole || plain ? -1 : b.away ? Math.max(FAR, b.view) : b.view
    if (!mesh) return
    // the sun draws the backs of things
    for (let k = 0; k < b.views.length; k++) for (const s of b.views[k] ?? []) mesh.seen(s.id, k === camera && s.seen, k === sun)
    mesh.seen(b.block, false, whole && plain)
  }

  private look(id: number): void {
    const it = this.items[id]
    if (it) this.mesh?.setVisibleAt(id, it.on && !it.hidden && it.bundle?.astray !== 0)
  }
  private change(id: number, on: boolean, home: boolean): void {
    const it = this.items[id]
    if (!it) return
    const was = it.on && it.home, now = on && home, b = it.bundle
    it.on = on
    it.home = home
    if (b && was !== now) {
      const whole = b.astray === 0
      b.astray += now ? -1 : 1
      if (whole !== (b.astray === 0)) {
        this.wrap(b)
        for (const m of b.members) this.look(m)
      }
    }
    this.look(id)
  }

  /** How well lit a piece is, by colour. */
  tint(id: number, r: number, g: number, b: number): void {
    this.mesh?.setColorAt(id, C.setRGB(r, g, b))
  }
  show(id: number, on: boolean): void {
    this.change(id, on, this.items[id]?.home ?? true)
  }
  /** Leave a piece out of the picture for now. It is still there. */
  hide(id: number, hidden: boolean): void {
    const it = this.items[id]
    if (!it || it.hidden === hidden) return
    it.hidden = hidden
    this.look(id)
  }
  /** Pose of a piece. `pivot` is where its body sat at rest, for pieces baked in world space. */
  place(id: number, p: THREE.Vector3, q: THREE.Quaternion, pivot?: THREE.Vector3): void {
    M.compose(p, q, ONE)
    if (pivot) M.multiply(BACK.makeTranslation(-pivot.x, -pivot.y, -pivot.z))
    this.mesh?.setMatrixAt(id, M)
    const it = this.items[id]
    if (it?.home) this.change(id, it.on, false)
  }
  /** Back to where it was built. */
  home(id: number): void {
    const it = this.items[id]
    if (!it || !this.mesh) return
    if (!it.home) this.mesh.setMatrixAt(id, it.at)
    this.change(id, true, true)
  }
  /** Pieces drawn as part of something bigger, and pieces in all. */
  tally(): { bundles: number; whole: number; pieces: number; hidden: number } {
    const all = [...this.bundles.values()]
    return { bundles: all.length, whole: all.filter((b) => b.astray === 0).length, pieces: this.items.length, hidden: this.items.filter((i) => i.hidden).length }
  }
}

/** Several baked shapes as one. */
function together(list: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries([...list])
  if (!g) throw new Error('Those pieces do not go together')
  return g
}
/** Is the eye beyond this side of the box? A metre early, to be safe. */
function past(box: THREE.Box3, [x, z]: readonly [number, number], eye: THREE.Vector3): boolean {
  return eye.x * x + eye.z * z > Math.max(box.min.x * x, box.max.x * x) + Math.max(box.min.z * z, box.max.z * z) - 1
}
