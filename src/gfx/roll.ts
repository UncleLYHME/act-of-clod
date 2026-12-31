import * as THREE from 'three'
import { SIGHT } from './sight.ts'

/** Where a shape is kept. */
interface Range { vertexStart: number; vertexCount: number; reservedVertexCount: number; indexStart: number; indexCount: number; reservedIndexCount: number; start: number; count: number; boundingBox: THREE.Box3 | null; boundingSphere: THREE.Sphere | null }
/** What three keeps to itself. `speed-roll` checks that it still means what we think. */
interface Inside {
  _instanceInfo: readonly { visible: boolean }[]
  _geometryInfo: readonly Range[]
  _visibilityChanged: boolean
  _multiDrawStarts: Int32Array
  _multiDrawCounts: Int32Array
  _multiDrawCount: number
  _mergedDrawCount: number
  _multiDrawBytesPerElement: number
  _indirectTexture: THREE.DataTexture
}
/** Whoever is looking has a list of their own, so that nothing has to be hidden from one and shown to the other in every frame. */
interface List { ids: Int32Array; at: Int32Array; n: number; start: Int32Array; count: Int32Array }

const BUCKETS = 48
const PV = new THREE.Matrix4(), FRUSTUM = new THREE.Frustum(), BALL = new THREE.Sphere(), P = new Float64Array(24), HEADS = new Int32Array(BUCKETS + 1)
const A = new THREE.Matrix4(), B = new THREE.Matrix4(), C = new THREE.Vector4(), D = new THREE.Vector4()
const TOGETHER = 1, APART = 2

/**
 * A `BatchedMesh` that knows who is in it. The original goes through everything it has ever been given to find out
 * what there is to draw; most of a town is not to be seen from anywhere, and most of the rest has not moved.
 */
export class Roll extends THREE.BatchedMesh {
  /** Nearest first, more or less, so that whatever is behind a wall is never painted. */
  nearest = false
  private readonly camera: List
  private readonly sun: List
  /** Middle and radius of each one, in the world. */
  private readonly balls: Float32Array
  /** The same, of the shape it was given. */
  private readonly own: Float32Array
  private readonly picked: Int32Array
  private readonly bucket: Uint8Array
  private joins: Uint8Array | null = null
  /** Everything a shape has, but no corners. For `addView`. */
  private readonly bare = new THREE.BufferGeometry()

  constructor(most: number, corners: number, index: number, material: THREE.Material) {
    super(most, corners, index, material)
    const list = (): List => ({ ids: new Int32Array(most), at: new Int32Array(most).fill(-1), n: 0, start: new Int32Array(most), count: new Int32Array(most) })
    this.camera = list()
    this.sun = list()
    this.balls = new Float32Array(most * 4)
    this.own = new Float32Array(most * 4)
    this.picked = new Int32Array(most)
    this.bucket = new Uint8Array(most)
    // the pieces move, the lot of them together does not
    this.sortObjects = this.frustumCulled = this.matrixAutoUpdate = false
  }
  private get inside(): Inside {
    return this as unknown as Inside
  }

  /**
   * One more shape, made of corners that are here already: a wall from far away is the same wall without its trimmings.
   * `corners` count from `first` in the whole of `geometry`, three to a triangle, and are used up. Has to fit in `index`, like any other.
   */
  addView(corners: Int32Array, first: number, box: THREE.Box3, ball: THREE.Sphere): number {
    // three counts from where the next new corner would go. This brings no new ones, so all of it is behind that
    const { attributes, index } = this.geometry, back = (attributes.position?.count ?? 0) - this.unusedVertexCount - first, view = this.bare
    if (!index) throw new Error('A view of nothing')
    for (let i = 0; i < corners.length; i++) corners[i] = (corners[i] as number) - back
    for (const [name, a] of Object.entries(attributes)) if (!view.hasAttribute(name)) view.setAttribute(name, new THREE.BufferAttribute(a.array.slice(0, 0), a.itemSize, a.normalized))
    view.setIndex(new THREE.BufferAttribute(corners, 1))
    view.boundingBox = box
    view.boundingSphere = ball
    const shape = this.addGeometry(view)
    // copied by now, and part of something far bigger
    view.setIndex(null)
    return shape
  }
  /** Where the next corners will go, for whoever can write them there without making them somewhere else first: `addGeometry` finds them in place. Null as long as there is nothing in here at all. */
  next(name: string, corners: number): THREE.TypedArray | null {
    const a = this.geometry.attributes[name]
    if (!a) return null
    const first = a.count - this.unusedVertexCount
    return a.array.subarray(first * a.itemSize, (first + corners) * a.itemSize)
  }
  /** What three does, but a whole list at a time. It goes through two function calls for every corner of every triangle, and a town has millions of those. */
  override setGeometryAt(shape: number, g: THREE.BufferGeometry): number {
    const { attributes, index } = this.geometry, info = this.inside._geometryInfo[shape], from = g.index?.array, position = g.getAttribute('position'), alike = Object.entries(attributes).every(([name, a]) => { const b = g.getAttribute(name); return b instanceof THREE.BufferAttribute && b.array.constructor === a.array.constructor })
    // only for what is new, whole, and made of the same numbers, each kind in a list of its own
    if (!info || !index || !from || !alike || info.indexCount !== -1 || info.reservedVertexCount !== position.count || info.reservedIndexCount !== from.length) return super.setGeometryAt(shape, g)
    const { vertexStart, indexStart } = info, to = index.array
    for (const [name, a] of Object.entries(attributes)) {
      const { array } = g.getAttribute(name), at = vertexStart * a.itemSize
      if (array.buffer !== a.array.buffer) a.array.set(array, at)
      else if (array.byteOffset !== a.array.byteOffset + at * a.array.BYTES_PER_ELEMENT) throw new Error('Corners in the wrong place')
      a.needsUpdate = true
    }
    for (let i = 0; i < from.length; i++) to[indexStart + i] = (from[i] as number) + vertexStart
    index.needsUpdate = true
    info.vertexCount = position.count
    info.indexCount = info.count = from.length
    info.start = indexStart
    info.boundingBox = g.boundingBox?.clone() ?? null
    info.boundingSphere = g.boundingSphere?.clone() ?? null
    this.inside._visibilityChanged = true
    return shape
  }
  override addInstance(shape: number): number {
    const id = super.addInstance(shape), ball = this.getBoundingSphereAt(shape, BALL) ?? BALL.set(BALL.center.set(0, 0, 0), 0)
    this.own.set([ball.center.x, ball.center.y, ball.center.z, ball.radius], id * 4)
    this.balls.set(this.own.subarray(id * 4, id * 4 + 4), id * 4)
    this.shape(id, shape, shape)
    this.seen(id, true, true)
    return id
  }
  override deleteInstance(id: number): this {
    this.seen(id, false, false)
    this.unlink(id)
    return super.deleteInstance(id)
  }
  override setMatrixAt(id: number, m: THREE.Matrix4): this {
    super.setMatrixAt(id, m)
    if (this.joins) this.align(id)
    const { elements: e } = m, { own, balls } = this, k = id * 4, x = own[k] ?? 0, y = own[k + 1] ?? 0, z = own[k + 2] ?? 0
    const a = e[0], b = e[1], c = e[2], d = e[4], f = e[5], g = e[6], h = e[8], i = e[9], j = e[10]
    balls[k] = a * x + d * y + h * z + e[12]
    balls[k + 1] = b * x + f * y + i * z + e[13]
    balls[k + 2] = c * x + g * y + j * z + e[14]
    balls[k + 3] = (own[k + 3] ?? 0) * Math.sqrt(Math.max(a * a + b * b + c * c, d * d + f * f + g * g, h * h + i * i + j * j))
    return this
  }
  override setColorAt(id: number, color: THREE.Color | THREE.Vector4): this {
    super.setColorAt(id, color)
    if (this.joins) this.align(id)
    return this
  }
  override setVisibleAt(id: number, on: boolean): this {
    this.seen(id, on, on)
    return this
  }
  override getVisibleAt(id: number): boolean {
    return (this.camera.at[id] ?? -1) >= 0
  }
  /** Distance to the current surface, not the pivot. For a size limit,
   * keep at least the given number of metres, even for a tiny piece. */
  within(id: number, eye: THREE.Vector3, metres: number, radii = 0): boolean {
    const k = id * 4, b = this.balls, r = b[k + 3] as number
    const reach = Math.max(metres, r * radii) + r
    return ((b[k] as number) - eye.x) ** 2 + ((b[k + 1] as number) - eye.y) ** 2 + ((b[k + 2] as number) - eye.z) ** 2 < reach * reach
  }
  /** Who gets to see it. */
  seen(id: number, camera: boolean, sun: boolean): void {
    put(this.camera, id, camera)
    put(this.sun, id, sun)
  }
  private unlink(id: number): void {
    if (!this.joins) return
    if (id) this.joins[id - 1] = 0
    this.joins[id] = 0
  }
  /** Which shape they see. The sun is easily fooled. */
  shape(id: number, camera: number, sun: number): void {
    // A substitute outline need not lie next to the old neighbours.
    if (this.joins) this.unlink(id)
    const { _geometryInfo: info } = this.inside, bytes = this.geometry.index?.array.BYTES_PER_ELEMENT ?? 4
    for (const [l, s] of [[this.camera, info[camera]], [this.sun, info[sun]]] as const) if (s) {
      l.start[id] = s.start * bytes
      l.count[id] = s.count
    }
  }

  /** Contiguous faces can share a draw as long as the first one's
   * transform and tint also describe every neighbour in the range. */
  join(first: number, n: number): void {
    if (n < 2) return
    const links = this.joins ??= new Uint8Array(this.picked.length)
    const { start, count } = this.camera, bytes = this.geometry.index?.array.BYTES_PER_ELEMENT ?? 4
    // Never bridge a gap if the batch reserves padding between shapes.
    for (let i = first; i < first + n - 1; i++) {
      if ((start[i] as number) + (count[i] as number) * bytes !== start[i + 1]) continue
      if (this.sun.start[i] !== start[i] || this.sun.start[i + 1] !== start[i + 1] || this.sun.count[i] !== count[i]) continue
      links[i] = this.match(i)
    }
  }
  /** Compare the values actually sent to the GPU, only on a change.
   * One board can flex or break off, then rejoin its row on reset. */
  private match(i: number): number {
    return this.getMatrixAt(i, A).equals(this.getMatrixAt(i + 1, B)) &&
      this.getColorAt(i, C).equals(this.getColorAt(i + 1, D)) ? TOGETHER : APART
  }
  private align(id: number): void {
    const links = this.joins!
    if (links[id - 1]) links[id - 1] = this.match(id - 1)
    if (links[id]) links[id] = this.match(id)
  }

  override onBeforeRender = (_r: unknown, _s: unknown, camera: THREE.Camera): void => { this.call(this.camera, camera, this.nearest) }
  override onBeforeShadow = (_r: unknown, _o: unknown, _c: unknown, sun: THREE.Camera): void => { this.call(this.sun, sun, false, true) }

  /** Everybody on the list who is in the picture. With `shade`, only if their shadow can be seen as well. */
  private call(l: List, eye: THREE.Camera, sort: boolean, shade = false): void {
    const { inside, balls, picked, bucket } = this, { ids, n } = l, starts = inside._multiDrawStarts, counts = inside._multiDrawCounts, who = inside._indirectTexture.image.data as Uint32Array
    FRUSTUM.setFromProjectionMatrix(PV.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse), eye.coordinateSystem, eye.reversedDepth)
    FRUSTUM.planes.forEach((p, i) => { P.set([p.normal.x, p.normal.y, p.normal.z, p.constant], i * 4) })
    const [ax = 0, ay = 0, az = 0, aw = 0, bx = 0, by = 0, bz = 0, bw = 0, cx = 0, cy = 0, cz = 0, cw = 0, dx = 0, dy = 0, dz = 0, dw = 0, ex = 0, ey = 0, ez = 0, ew = 0, fx = 0, fy = 0, fz = 0, fw = 0] = P
    let m = 0
    if (sort) HEADS.fill(0)
    for (let i = 0; i < n; i++) {
      const id = ids[i] as number, k = id * 4, x = balls[k] as number, y = balls[k + 1] as number, z = balls[k + 2] as number, r = -(balls[k + 3] as number)
      if (ax * x + ay * y + az * z + aw < r || bx * x + by * y + bz * z + bw < r || cx * x + cy * y + cz * z + cw < r || dx * x + dy * y + dz * z + dw < r || ex * x + ey * y + ez * z + ew < r) continue
      // the near plane last: it also says how far away it is
      const far = fx * x + fy * y + fz * z + fw
      if (far < r || (shade && !SIGHT.catches(x, y, z, -r))) continue
      if (sort) {
        const b = far <= 1 ? 0 : Math.min(BUCKETS - 1, (Math.sqrt(far) * 3) | 0)
        bucket[m] = b
        HEADS[b + 1] = (HEADS[b + 1] as number) + 1
      }
      picked[m++] = id
    }
    if (sort) for (let b = 0; b < BUCKETS; b++) HEADS[b + 1] = (HEADS[b + 1] as number) + (HEADS[b] as number)
    for (let i = 0; i < m; i++) {
      const id = picked[i] as number
      let to = i
      if (sort) {
        const b = bucket[i] as number
        to = HEADS[b] as number
        HEADS[b] = to + 1
      }
      starts[to] = l.start[id] as number
      counts[to] = l.count[id] as number
      who[to] = id
    }
    if (this.joins) {
      // The near-to-far order needn't put neighbours next to each
      // other. Use the scratch list as a membership table instead.
      picked.fill(0)
      for (let i = 0; i < m; i++) picked[who[i] as number] = 1
      let write = 0
      for (let i = 0; i < m; i++) {
        const id = who[i] as number
        if (this.joins[id - 1] === TOGETHER && picked[id - 1]) continue
        let count = l.count[id] as number
        for (let j = id; this.joins[j] === TOGETHER && picked[j + 1]; j++) count += l.count[j + 1] as number
        starts[write] = l.start[id] as number
        counts[write] = count
        who[write++] = id
      }
      m = write
    }
    inside._indirectTexture.needsUpdate = true
    inside._multiDrawCount = m
    inside._mergedDrawCount = 0
    inside._multiDrawBytesPerElement = this.geometry.index?.array.BYTES_PER_ELEMENT ?? 4
  }

  /** For the tools. Three has not been told who can be seen. */
  override raycast(ray: THREE.Raycaster, hits: THREE.Intersection[]): void {
    this.inside._instanceInfo.forEach((i, id) => { i.visible = this.getVisibleAt(id) })
    super.raycast(ray, hits)
  }
}

function put(l: List, id: number, on: boolean): void {
  const at = l.at[id] ?? -1
  if (on === at >= 0) return
  if (on) {
    l.at[id] = l.n
    l.ids[l.n++] = id
    return
  }
  // the last one takes its place
  const last = l.ids[--l.n] ?? 0
  l.ids[at] = last
  l.at[last] = at
  l.at[id] = -1
}
