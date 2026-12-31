import * as THREE from 'three'
import { breathe } from '../core/breathe.ts'
import { Batch, type Cut, type Detail } from './batch.ts'
import { bounds } from './bounds.ts'
import { Distant, type Copy } from './distant.ts'
import { MOST } from './facets.ts'
import { Packer, type Face } from './pack.ts'
import { Roll } from './roll.ts'
import { surface } from './surface.ts'
import { windows } from './windows.ts'
import { build, TIERS, type Tier } from './tier.ts'

const SKYLINE = -2, HAZE = 344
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
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), C = new THREE.Color(), M = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1), BACK = new THREE.Matrix4(), S = new THREE.Vector3(), BOX = new THREE.Box3()

/** A room is visible through a window. Ground cover is seen nearly
 * edge-on. A street tree keeps its full silhouette against the sky. */
type Range = 'room' | 'ground' | 'street'
type Draw = (b: Batch) => void
/** Beyond this distance on Fast, repeat one outline per style. */
interface Repeated { draft: Draw; from: number; outline?: Draw }
interface DetailView {
  copy?: Copy
  id: number
  full: number
  draft: number
  near: boolean
  span: number
  far: boolean
}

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
  range?: Range
  detail?: DetailView
}
/** Half a floor of a building. `out` is the way its windows face, `ends` the ways its other sides do. */
export interface Group {
  key: string
  /** The building's wall colour on the skyline. */
  color?: number
  out: readonly [x: number, z: number]
  ends: readonly (readonly [x: number, z: number])[]
  /** Never hidden behind the rest of its building. */
  top: boolean
  /** Seen from both sides, so only ever simplified. */
  middle: boolean
}
/** What there is of a bundle that looks one way. */
interface Side extends Omit<Face, 'shape'> { id: number; seen: boolean }
/** Pieces that are drawn as one for as long as none of them has gone anywhere. */
interface Bundle {
  group: Group
  box: THREE.Box3
  /** The ways to draw it: everything, and then `VIEWS`. */
  views: readonly (readonly Side[])[]
  /** As a plain block, for shadows. */
  block: number
  skyline?: Copy
  /** Which of the views the camera gets. -1 is hidden, -2 is the skyline. */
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
  /** What is left of a piece in each of `VIEWS`. */
  private readonly outlines = new Map<number, readonly (readonly Cut[])[]>()
  private readonly items: Item[] = []
  private readonly rows: number[][] = []
  private readonly shared = new Map<string, number>()
  private readonly small = new Map<number, number>()
  private readonly details: DetailView[] = []
  private readonly distant = new Distant()
  private nosy = Infinity
  private fine = 32
  private readonly bundles = new Map<string, Bundle>()
  private mesh: Roll | null = null
  private readonly cracks: boolean

  constructor(cracks: boolean) {
    this.cracks = cracks
  }

  /** Pieces made side by side in the same frame, like a shop window
   * and its door. They can come apart without replacing their geometry. */
  row(ids: number[]): void {
    this.rows.push(ids)
  }

  /** A one-off piece whose geometry is already in world space. */
  one(b: Batch): number {
    if (this.group) this.outlines.set(this.items.length, b.outlines(VIEWS))
    this.geos.push(b.bake())
    let bundle: Bundle | null = null
    if (this.group) {
      bundle = this.bundles.get(this.group.key) ?? { group: this.group, box: new THREE.Box3(), views: [], block: -1, view: 0, away: false, far: 0, members: [], astray: 0 }
      this.bundles.set(this.group.key, bundle)
      bundle.members.push(this.items.length)
    }
    return this.items.push({ geo: this.geos.length - 1, at: new THREE.Matrix4(), on: true, home: true, hidden: false, bundle }) - 1
  }
  /** One more of something. Only give a range to pieces that can drop
   * out of sight. Keep the skyline, bridge decks and tracks intact. */
  of(key: string, build: (b: Batch) => void, at: readonly [number, number, number], ry = 0,
    indoor: boolean | Draw | Repeated = false, range?: Range): number {
    let geo = this.shared.get(key)
    if (geo === undefined) {
      const b = new Batch()
      build(b)
      let draft = indoor === true ? b.distant() : null
      geo = this.geos.push(b.bake()) - 1
      const draw = typeof indoor === 'object' ? indoor.draft : indoor
      if (typeof draw === 'function') {
        const far = new Batch()
        draw(far)
        draft = far.bake()
        if (typeof indoor === 'object') {
          if (indoor.outline) {
            const outline = new Batch()
            indoor.outline(outline)
            this.distant.register(geo, outline.bake(), indoor.from)
          } else this.distant.register(geo, draft.clone(), indoor.from)
        }
      }
      if (draft) this.small.set(geo, this.geos.push(draft) - 1)
      this.shared.set(key, geo)
    }
    return this.items.push({ geo, at: new THREE.Matrix4().makeRotationY(ry).setPosition(...at), on: true, home: true, hidden: false, bundle: null, range }) - 1
  }

  /** `told` hears how far along it is, 0 to 1. */
  async finish(scene: THREE.Scene, told: (done: number) => Promise<void> = async () => {}): Promise<void> {
    const { geos, items } = this, block = new Batch().box(1, 1, 1, 0, 0, 0, 0xffffff, undefined, 0).bake(), bundles = [...this.bundles.values()], shapes: number[] = []
    let verts = 0, index = 0
    for (const g of [...geos, block]) {
      verts += g.getAttribute('position').count
      index += g.index?.count ?? 0
    }
    for (const { members } of bundles) for (const i of members) {
      index += geos[items[i]?.geo ?? -1]?.index?.count ?? 0
      for (const view of this.outlines.get(i) ?? []) for (const c of view) index += c.corners.length
    }
    const mesh = new Roll(items.length + bundles.length * (1 + (1 + VIEWS.length) * MOST), verts, index, surface(this.cracks)), packer = new Packer(mesh), views: Face[][][] = []
    for (const { members } of bundles) {
      await told((views.length / bundles.length) * 0.95)
      const own = members.map((i) => items[i]?.geo ?? -1), packed = packer.add(own.map((geo, k) => ({ geo: geos[geo] ?? block, cuts: this.outlines.get(members[k] ?? -1) ?? [] })))
      packed.shapes.forEach((shape, k) => { shapes[own[k] ?? -1] = shape })
      views.push(packed.views)
      await breathe()
    }
    for (const [i, g] of geos.entries()) {
      if (shapes[i] !== undefined) continue
      shapes[i] = mesh.addGeometry(bounds(g))
      await breathe()
    }
    const plain = mesh.addGeometry(bounds(block))
    for (const g of [...geos, block]) g.dispose()
    geos.length = 0
    // a piece has the same number here as it has there
    for (const it of items) {
      const full = shapes[it.geo] ?? 0, id = mesh.addInstance(full), draft = shapes[this.small.get(it.geo) ?? -1]
      mesh.setMatrixAt(id, it.at)
      if (draft !== undefined || it.range) {
        const span = !it.range ? Infinity : it.range === 'room' ? 0 : it.range === 'ground' ? 1 : 2
        it.detail = { id, full, draft: draft ?? full, near: true, span, far: false }
        it.detail.copy = this.distant.copy(it.geo, it.at)
        this.details.push(it.detail)
      }
    }
    this.small.clear()
    for (const row of this.rows) for (let i = 1; i < row.length; ++i) {
      const prev = row[i - 1]
      if (prev !== undefined && row[i] === prev + 1) mesh.join(prev, 2)
    }
    this.rows.length = 0
    // Negative keys keep these apart from the stock shape numbers.
    const palette = new Set(bundles.map(b => b.group.color ?? 0xb49984))
    for (const color of palette) {
      const floor = new Batch()
      windows(floor, 1, 1, 1, -.5, 1, (color % 1009) / 100, color, .25)
      this.distant.register(-1 - color, floor.bake(), HAZE)
    }
    bundles.forEach((bundle, b) => {
      bundle.views = (views[b] ?? []).map((sides) => {
        const view = sides.map(({ shape, way, from }): Side => {
          const id = mesh.addInstance(shape), box = mesh.getBoundingBoxAt(shape, BOX)
          mesh.setMatrixAt(id, M.identity())
          if (box) bundle.box.union(box)
          return { id, way, from, seen: true }
        })
        // Only whole walls share a transform. Loose pieces above have
        // their own matrices and tints, even when they are back at home.
        if (view[0]) mesh.join(view[0].id, view.length)
        return view
      })
      bundle.block = mesh.addInstance(plain)
      // Beyond the river the old town is a silhouette in the haze.
      // Each half-floor still comes apart if its building is damaged.
      bundle.skyline = this.distant.copy(-1 - (bundle.group.color ?? 0xb49984), M.compose(bundle.box.getCenter(V), Q, bundle.box.getSize(S)))
      // just inside the walls, or they would stand in their own shade
      mesh.setMatrixAt(bundle.block, M.compose(bundle.box.getCenter(V), Q, bundle.box.getSize(S).subScalar(EDGE * 2)))
    })
    await breathe()
    this.outlines.clear()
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
    this.distant.finish(scene)
  }
  /** How much trouble to go to. */
  set care({ sharp, fussy, nosy = Infinity, fine = 32 }: Pick<Tier, 'sharp' | 'fussy'> & Partial<Pick<Tier, 'nosy' | 'fine'>>) {
    this.sharp = sharp
    this.fussy = fussy
    this.nosy = nosy
    this.fine = Math.min(fine, 32)
    this.stale = true
  }
  set shadows(on: boolean) {
    if (this.mesh) this.mesh.castShadow = on
  }

  /** Decide how much of everything can be seen from here. What is far away can wait its turn, unless somebody has cut to another camera. */
  view(eye: THREE.Vector3): void {
    const { order, was } = this, step = was.distanceToSquared(eye), all = this.stale || step > 9
    this.still = step > 1e-4 ? 0 : this.still + 1
    if (!all && this.still > LAP && !this.details.length) return
    was.copy(eye)
    this.turn = (this.turn + 1) % LAP
    // A chair can move while the eye stays still. Update both its silhouette
    // and its shadow, with a little overlap to stop distant trim blinking.
    const mesh = this.mesh
    if (mesh) for (let i = all ? 0 : this.turn; i < this.details.length; i += all ? 1 : LAP) {
      const item = this.details[i]
      if (!item) continue
      this.focus(mesh, item, eye)
    }
    for (let i = 0; i < order.length; i++) {
      const b = order[i]
      if (!b || !(all || b.far < CLOSE || i % LAP === this.turn)) continue
      const { view, away } = b
      if (this.judge(b, eye) || b.view !== view || b.away !== away || this.stale) this.wrap(b)
    }
    this.stale = false
  }
  /** Use the sphere at its current pose, including a loose or carried
   * object. A separate flag leaves shutters and damaged parts alone. */
  private focus(mesh: Roll, item: DetailView, eye: THREE.Vector3): void {
    if (item.span !== Infinity) {
      const margin = item.far ? .95 : 1
      const far = !mesh.within(item.id, eye, this.nosy * margin, item.span * this.sharp * margin)
      if (far !== item.far) {
        item.far = far
        this.look(item.id)
      }
      if (far) return
    }
    const copy = item.copy
    if (copy) {
      const distance = copy.from * Math.max(1, this.sharp / TIERS.low.sharp)
      const beyond = !mesh.within(item.id, eye, distance * (copy.beyond ? .95 : 1))
      if (copy.beyond !== beyond) {
        copy.beyond = beyond
        this.look(item.id)
      }
    }
    if (item.full === item.draft) return
    const near = mesh.within(item.id, eye, item.near ? this.fine : this.fine - 3)
    if (near === item.near) return
    const shape = near ? item.full : item.draft
    item.near = near
    mesh.shape(item.id, shape, shape)
  }
  /** True if it shows a different side. */
  private judge(b: Bundle, eye: THREE.Vector3): boolean {
    const far = b.far = b.box.distanceToPoint(eye), { out, ends, top } = b.group
    const horizon = b.skyline && b.skyline.from * Math.max(1, this.sharp / TIERS.low.nosy)
    if (horizon && !this.fussy && far > horizon * (b.view === SKYLINE ? .95 : 1)) {
      b.view = SKYLINE
      b.away = true
      return false
    }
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
    if (b.skyline) b.skyline.visible = whole && b.view === SKYLINE
    // the sun draws the backs of things
    for (let k = 0; k < b.views.length; k++) for (const s of b.views[k] ?? []) mesh.seen(s.id, k === camera && s.seen, k === sun)
    mesh.seen(b.block, false, whole && plain)
  }

  private look(id: number): void {
    const it = this.items[id]
    if (!it || !this.mesh) return
    const shown = it.on && !it.hidden && !it.detail?.far && it.bundle?.astray !== 0
    const copy = it.detail?.copy
    if (copy) copy.visible = shown && copy.beyond && !copy.tinted
    this.mesh.seen(id, shown && !copy?.visible, shown)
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
    const copy = this.items[id]?.detail?.copy
    if (copy) {
      copy.tinted = r !== 1 || g !== 1 || b !== 1
      this.look(id)
    }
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
  /** Draw small moving parts with the same visibility and pose as the cabinet. */
  attachment(id: number, eye: THREE.Vector3, metres: number, target: THREE.Matrix4): boolean {
    const mesh = this.mesh
    if (!mesh?.getVisibleAt(id) || !mesh.within(id, eye, metres)) return false
    mesh.getMatrixAt(id, target)
    return true
  }
  /** Pose of a piece. `pivot` is where its body sat at rest, for pieces baked in world space. */
  place(id: number, p: THREE.Vector3, q: THREE.Quaternion, pivot?: THREE.Vector3): void {
    M.compose(p, q, ONE)
    if (pivot) M.multiply(BACK.makeTranslation(-pivot.x, -pivot.y, -pivot.z))
    this.mesh?.setMatrixAt(id, M)
    const it = this.items[id]
    it?.detail?.copy?.place(M)
    // Once outside its original slot, model indoor stock like any
    // street object. A physics reset can also bring it back via place().
    if (it?.range === 'room' && it.detail) it.detail.span = V.setFromMatrixPosition(it.at).distanceToSquared(p) > .09 ? 2 : 0
    if (it?.detail && (it.range || it.detail.copy) && this.mesh && !this.stale) this.focus(this.mesh, it.detail, this.was)
    if (it?.home) this.change(id, it.on, false)
  }
  /** Back to where it was built. */
  home(id: number): void {
    const it = this.items[id]
    if (!it || !this.mesh) return
    if (!it.home) {
      this.mesh.setMatrixAt(id, it.at)
      it.detail?.copy?.place(it.at)
      if (it.range === 'room' && it.detail) it.detail.span = 0
      if (it.detail && (it.range || it.detail.copy) && !this.stale) this.focus(this.mesh, it.detail, this.was)
    }
    this.change(id, true, true)
  }
  /** Pieces drawn as part of something bigger, and pieces in all. */
  tally(): { bundles: number; whole: number; pieces: number; hidden: number } {
    const all = [...this.bundles.values()]
    return { bundles: all.length, whole: all.filter((b) => b.astray === 0).length, pieces: this.items.length, hidden: this.items.filter((i) => i.hidden).length }
  }
}

/** Is the eye beyond this side of the box? A metre early, to be safe. */
function past(box: THREE.Box3, [x, z]: readonly [number, number], eye: THREE.Vector3): boolean {
  return eye.x * x + eye.z * z > Math.max(box.min.x * x, box.max.x * x) + Math.max(box.min.z * z, box.max.z * z) - 1
}
