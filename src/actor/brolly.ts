import * as THREE from 'three'
import { clamp, lerp, makeRng, TAU } from '../core/math.ts'
import { Batch } from '../gfx/batch.ts'
import type { Particles } from '../gfx/particles.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Worn } from '../rules/shop.ts'

const brass = 0xd99f40, plum = 0x603671, canvas = 0xffedcd, leather = 0x723728
const PANELS = 10, ARC = TAU / PANELS, SPAN = .766, SAG = .267
const up = new THREE.Vector3(0, 1, 0), point = new THREE.Vector3()
const ease = THREE.MathUtils.smoothstep

/** A panel between two bent spokes. The seam sits slightly below
 * the taut cloth. Its cut-away hem rises between the tips. */
function cloth(panel: number, inside: boolean) {
  const pos: number[] = [], triangles: number[] = []
  const along = 8, around = 6
  for (let i = 0; i <= along; i++) for (let j = 0; j <= around; j++) {
    const u = i / along, arc = j / around, angle = ARC * (panel + arc)
    const taut = Math.sin(arc * Math.PI)
    const r = .012 + (SPAN - .012) * u * (1 - .074 * u ** 2 * taut)
    const y = -.015 - (SAG - .015) * u ** 1.88 + .067 * taut * u ** 1.41
    pos.push(r * Math.sin(angle), y - (inside ? .003 : 0), r * Math.cos(angle))
    if (!j || !i) continue
    const k = i * (around + 1) + j, a = k - around - 2, b = a + 1, c = k - 1
    if (inside) triangles.push(a, b, c, b, k, c)
    else triangles.push(a, c, b, b, c, k)
  }
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  shape.setIndex(triangles)
  shape.computeVertexNormals()
  return shape
}

function shade() {
  const b = new Batch()
  for (let j = 0; j < PANELS; j++) {
    const x = Math.sin(ARC * j), z = Math.cos(ARC * j)
    b.put(cloth(j, false), j % 2 ? canvas : 0x774897, LOOK.matte)
      .put(cloth(j, true), j % 2 ? 0xeac8a5 : plum, LOOK.matte)
    const rib = Array.from({ length: 9 }, (_, k): [number, number, number] => {
      const u = k / 8, r = .012 + (SPAN - .012) * u
      return [r * x, -.018 - (SAG - .015) * u ** 1.88, r * z]
    })
    const trim = Array.from({ length: 7 }, (_, k): [number, number, number] => {
      const arch = Math.sin(k / 6 * Math.PI), r = SPAN * (1 - .074 * arch), a = (j + k / 6) * ARC
      return [r * Math.sin(a), -SAG + .067 * arch, r * Math.cos(a)]
    })
    b.pipe(rib, .008, 0x532942, LOOK.metal, 10)
      .pipe(trim, .008, brass, LOOK.paint, 9)
      .ball(.017, x * SPAN, -SAG - .006, z * SPAN, brass, LOOK.metal)
  }
  const mesh = b.mesh(), g = mesh.geometry
  const pos = g.getAttribute('position') as THREE.BufferAttribute, open = pos.array.slice()
  const folded = new Float32Array(open.length)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const angle = Math.atan2(x, z), arm = Math.hypot(x, z)
    const along = arm / SPAN
    const r = .023 + .037 * along + .024 * Math.sin(along * Math.PI) + .021 * Math.cos(angle * PANELS) * along
    folded[3 * i] = r * Math.sin(angle)
    folded[3 * i + 1] = -.012 - .564 * along + .36 * (y + SAG * along ** 2)
    folded[3 * i + 2] = r * Math.cos(angle)
  }
  // Rebuild normals in floating point only while opening. The ordinary
  // packed normals don't have enough precision for summing adjacent faces.
  g.deleteAttribute('normal')
  g.computeVertexNormals()
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), .866)
  const spread = (k: number) => {
    for (let i = 0; i < open.length; i++) pos.array[i] = lerp(folded[i]!, open[i]!, k)
    pos.needsUpdate = true
    g.computeVertexNormals()
  }
  return { mesh, spread }
}

function pole(radius: number, color: number) {
  return new Batch().cyl(radius, radius, 1, 0, .5, 0, color, LOOK.metal, 12).mesh()
}

function fit(rod: THREE.Mesh, y: number, z: number, end: number, back: number) {
  rod.position.set(0, y, z)
  rod.scale.y = Math.max(.001, Math.hypot(end - y, back - z))
  rod.quaternion.setFromUnitVectors(up, point.set(0, end - y, back - z).normalize())
}

/** A telescopic umbrella on a shoulder harness. The crown clears
 * the hair before spreading, and packs away before entering a car. */
export class Brolly {
  readonly mesh: THREE.Mesh
  private readonly canopy = shade()
  private readonly outer = pole(.022, 0x5b304d)
  private readonly inner = pole(.015, 0xb17433)
  private readonly arm = pole(.013, brass)
  private readonly cap = new Batch().cyl(.013, .025, .082, 0, .017, 0, brass, LOOK.metal)
    .ball(.032, 0, -.002, 0, plum, LOOK.paint).ball(.044, 0, -.051, 0, brass, LOOK.metal).mesh()
  private readonly inverse = new THREE.Matrix4()
  private readonly ray = new THREE.Vector3()
  private readonly height: number
  private readonly back: number
  private readonly r = makeRng(207)
  private rim = 0
  private time = 0
  private hold = 0
  private opening = 1
  private radius = SPAN
  private spread = 1
  stow = false

  constructor(w: Worn, bulk: number) {
    const hair = w.hair === 'beehive' ? .382 : 0
    const hat = w.hat === 'chicken' ? .438 : w.hat === 'teacosy' ? .148 : 0
    this.height = 1.146 + hair + hat
    this.back = -.568 - (hair ? .125 : 0)
    const pack = new Batch()
    pack.box(.273, .29, .092, 0, -.036, -.234, leather, LOOK.matte, .036)
      .box(.206, .171, .038, 0, -.045, -.28, 0x9f5330, LOOK.matte, .019)
      .box(.294, .037, .054, 0, .066, -.263, brass, LOOK.metal, .012)
      .cyl(.051, .058, .103, 0, -.158, -.309, brass, LOOK.metal)
      .pipe([[0, -.19, -.303], [0, -.274, -.303], [-.053, -.339, -.303], [-.128, -.328, -.303], [-.149, -.262, -.303]],
        .021, leather, LOOK.wood, 18)
    for (const s of [-1, 1]) {
      pack.pipe([[.105 * s, -.145, -.24], [.18 * s, .082, -.156], [.154 * s, .208, -.06],
        [.15 * s, .211, .091 + bulk], [.177 * s, -.045, .179 + bulk]], .02, 0x492842, LOOK.matte)
    }
    this.mesh = pack.mesh()
    this.mesh.position.z = -bulk
    this.mesh.add(this.outer, this.inner, this.arm, this.cap, this.canopy.mesh)
    this.pose()
  }

  private pose() {
    const t = this.opening
    const rise = ease(t, .101, .564), slide = ease(t, .742, 1), spread = ease(t, .461, .85)
    // The ribs sweep down past the hair. Swing the folded bundle
    // clear of the bun, then raise it and draw it over the wearer.
    const extra = ease(t, 0, .277) * (1 - ease(t, .648, .873))
    const top = lerp(.257, this.height, rise) + .124 * extra
    const back = lerp(-.349, this.back, ease(t, 0, .252)) - .157 * extra
    const z = lerp(back, -.108, slide)
    // The back joint must pass beneath the rear rib, which drops
    // away from the crown as the arm extends.
    const u = (z - back) / lerp(.081, SPAN, spread)
    const reach = lerp(.564 * u, (SAG - .015) * u ** 1.88, spread)
    const y = top - .063 - reach
    const join = lerp(-.16, y, .482)
    fit(this.outer, -.16, -.309, join + .023, back)
    fit(this.inner, join, back, y, back)
    fit(this.arm, y, back, top - .05, z)
    this.cap.position.set(0, top, z)
    this.canopy.mesh.position.copy(this.cap.position)
    if (spread !== this.spread) this.canopy.spread(spread)
    this.spread = spread
    this.radius = SPAN * spread
  }

  move(dt: number) {
    // Small gaps in a porch roof shouldn't pump the canopy.
    if (this.stow) this.hold = .168
    else if (this.hold > 0) this.hold -= dt
    const next = clamp(this.opening + (this.stow || this.hold > 0 ? -3.6 : 2.41) * dt)
    if (next === this.opening) return
    this.opening = next
    this.pose()
  }

  get shade() { return this.spread >= .32 ? this.canopy.mesh : undefined }
  get span() { return this.radius * .962 }

  /** Project raindrops back up the same slant used by the weather.
   * A tilted or upside-down umbrella can't shelter every sleeve. */
  rain(dt: number, k: number, particles: Particles): boolean {
    if (!this.shade) return false
    const { mesh } = this.canopy
    mesh.updateWorldMatrix(true, false)
    this.inverse.copy(mesh.matrixWorld).invert()
    this.ray.set(k > .8 ? -5 : -1, 27, k > .8 ? -2.5 : -.4).transformDirection(this.inverse)
    if (this.ray.y < .125) return false
    if (this.spread === 1 && (this.time -= dt * k) < 0) {
      this.time = this.r.range(.054, .159)
      this.rim = (this.rim + this.r.int(1, 4)) % PANELS
      const a = this.rim * ARC
      point.set(Math.sin(a) * SPAN, -SAG - .028, Math.cos(a) * SPAN).applyMatrix4(mesh.matrixWorld)
      particles.burst('drop', point, { n: 1, speed: .12, life: .53, size: .019, color: [0xadd5ff, 0xe0f5ff],
        push: { x: 0, y: -.68, z: 0 } })
    }
    return true
  }

  covers(p: THREE.Vector3): boolean {
    point.copy(p).applyMatrix4(this.inverse)
    const d = (-SAG + .028 - point.y) / this.ray.y
    if (point.y > -.02) return false
    const x = point.x + this.ray.x * Math.max(0, d), z = point.z + this.ray.z * Math.max(0, d)
    return x * x + z * z < this.span ** 2
  }
}
