import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Batch, prototype } from '../gfx/batch.ts'
import { silhouettes } from '../gfx/pool.ts'
import { LOOK, type Look } from '../gfx/surface.ts'
import { ORDINARY, RAPIER, type Physics } from '../physics/physics.ts'
import type { Thing } from '../physics/thing.ts'
import { carPart, distance } from './cars/views.ts'

const INK = 0x262839, SILVER = 0xcdd4d5, LINER = 0x41425a
const LEVER_Z = .066, PIN = .073
const UP = new THREE.Vector3(0, 1, 0)
const spin = new THREE.Quaternion(), to = new THREE.Vector3()
const HATCH = { width: .88, back: -.34, front: .657, low: -.252, high: .31, glass: .75, frame: .36, roof: .943, bar: -.159, hand: .205 }
const REAR = { ...HATCH, back: -1.062, front: HATCH.back, frame: -.37, bar: -.898, hand: .233 }
const VAN = { width: .97, back: .814, front: 1.637, low: .101, high: .63, glass: .89, frame: 1.42, roof: 1.244, bar: .977, hand: .472 }
export const jamb = (van: boolean, rear = false) => van ? VAN : rear ? REAR : HATCH

/** The door carries the backing. In the driver view a live pane sits
 * just proud of its silver face. */
const wing = { x: .95, y: .438, z: .471, width: .153, height: .082, depth: .025 }
const truckWing = { x: 1.026, y: .8, z: 1.46, width: .12, height: .24, depth: .027 }
export const wingMirror = (van: boolean) => van ? truckWing : wing

/** Lined tray between the seats. Its base is just above the footwell. */
const trays = [{ y: HATCH.low + .016, z: .014 }, { y: VAN.low + .016, z: 1.154 }] as const
export const tray = (van: boolean) => trays[van ? 1 : 0]

/** Top of the fully extended board in cab space. */
export const VAN_STEP = { x: 1.26, y: -.27, z: .71, width: .304, length: .43 } as const

/** A single bar keeps the glint of the handle as the car drives off.
 * Welding the small rounded edges together erases the entire grip. */
function distantBar(mesh: THREE.Mesh, length: number, colour: number, look: Look): void {
  if (silhouettes.has(mesh.geometry)) return
  const bar = new Batch().box(.04, .037, length, 0, 0, 0, colour, look, 0).bake()
  silhouettes.set(mesh.geometry, [bar, bar, bar])
}

function runningBoard(s: number): THREE.Mesh {
  return prototype('van step:' + s, b => {
    const { width, length } = VAN_STEP
    for (const e of [-1, 1]) {
      b.box(.35, .038, .049, -s * .218, -.069, e * .105 - .058, INK, LOOK.rubber, .009)
    }
    b.box(width, .063, length, 0, -.049, 0, INK, LOOK.rubber, .019)
    b.box(width - .009, .016, length - .012, 0, -.015, 0, SILVER, LOOK.metal, .005)
    b.box(.021, .032, length - .05, s * (width / 2 - .006), -.038, 0, 0xf0ae39, LOOK.paint, .007)
    for (let i = -2; i <= 2; i++) b.box(.021, .014, length - .038, i * .059, -.007, 0, INK, LOOK.rubber, .004)
  })
}

const skins = new Map<number, THREE.BufferGeometry>()
function pressing(s: number, van: boolean, far: boolean, rear: boolean): THREE.BufferGeometry {
  const id = s * (1 + +van + 2 * +far + 4 * +rear)
  const saved = skins.get(id)
  if (saved) return saved
  const { width: w, back, front, low, high } = jamb(van, rear)
  const length = front - back, inner = w - .142, height = high - low
  const skin = new THREE.Shape([
    [inner, low], [w - .039, low], [w, low + .058],
    ...(far ? [] : [.21, .32, .43, .54, .65, .73].map(t => [w, low + height * t])),
    [w, high - .12], [w - .022, high - .057],
    [w - .072, high - .012], [inner, high],
  ].map(([x, y]) => new THREE.Vector2(s * x!, y)))
  const panel = new THREE.ExtrudeGeometry(skin, far
    ? { depth: length - .023, steps: 1, bevelEnabled: false }
    : { depth: length - .039, steps: 14, bevelSize: .008, bevelThickness: .008, bevelSegments: 2 })
  if (rear) {
    // Press the lower return round the forward half of the wheel arch.
    const p = panel.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const z = back + .0195 + p.getZ(i)
      const sill = Math.max(low, -.31 + Math.sqrt(Math.max(0, .43 ** 2 - (z + 1.08) ** 2)))
      p.setY(i, high - (high - p.getY(i)) * (high - sill) / height)
    }
    panel.computeVertexNormals()
  }
  // Share normals across each face when the steel takes a crease.
  panel.deleteAttribute('uv')
  const welded = mergeVertices(panel, 1e-4)
  skins.set(id, welded)
  return welded
}

/** A separate pressing that follows the belt line and skirt of the wing.
 * The glass is mounted by Cabins so it can still break independently. */
function panel(b: Batch, s: number, van: boolean, paint: number, cap: number, taxi: boolean, rear: boolean): void {
  const { width: w, back, front, low, high, glass, frame, roof, bar, hand } = jamb(van, rear)
  const length = front - back, z = (front + back) / 2, inner = w - .142
  const height = high - low, mid = (high + low) / 2
  b.put(pressing(s, van, !!distance(b), rear), paint, LOOK.enamel, 0, 0, back + (distance(b) ? .0115 : .0195))
  if (rear) {
    b.box(.043, .151, length - .074, s * inner, .206, z, LINER, LOOK.matte, .013)
    b.box(.093, .037, .396, s * (inner - .053), .126, z, INK, LOOK.rubber, .016)
    b.box(.049, .343, .25, s * inner, -.038, front - .145, LINER, LOOK.matte, .016)
  } else {
    b.box(.043, height - .038, length - .075, s * inner, mid, z, LINER, LOOK.matte, .017)
    b.box(.022, height * .42, length - .103, s * (inner - .022), mid - .011, z, 0x666781, LOOK.paint, .011)
    b.box(.087, .043, length * .63, s * (inner - .056), mid - .041, z, INK, LOOK.rubber, .018)
  }
  const grip = rear ? .212 : mid + .064
  b.box(.018, .081, .25, s * (inner - .04), grip, z + LEVER_Z, INK, LOOK.rubber, .009)
  // Pivot at the rear end. Leave space behind the lever for fingers.
  b.box(.068, .034, .025, s * (inner - .074), grip, z + LEVER_Z - PIN, 0x818591, LOOK.metal, .007)
  if (!rear) b.box(.015, .049, .106, s * (inner - .023), low + .063, back + .119, 0xcd3c30, LOOK.glow, .006)
  // Glass run, weather strip and thin chrome belt line.
  const h = roof - high, span = frame - back
  b.box(.064, .047, length - .034, s * (glass + .012), high + .015, z, INK, LOOK.rubber, .01)
  b.box(.024, .018, length - .052, s * (glass + .044), high + .037, z, SILVER, LOOK.metal, .006)
  b.box(.044, .043, span - .013, s * glass, roof - .012, back + span / 2, INK, LOOK.rubber, .014)
  for (const a of [back + .05, frame - .012]) b.box(.048, h, .036, s * glass, high + h / 2, a, INK, LOOK.rubber, .011)
  b.box(.027, .085, .247, s * w, hand - .018, bar, INK, LOOK.rubber, .013)
  b.cyl(.022, .022, .024, s * (w + .003), hand - .098, bar - .067, SILVER, LOOK.metal, 10, { rz: Math.PI / 2 })
  if (rear) {
    b.box(.028, .075, .278, s * .885, -.17, -.494, 0x3e4952, LOOK.rubber, .01)
    if (taxi) checks(b, s, false)
    return
  }
  if (!distance(b)) for (const a of [back + .01, front - .01]) {
    b.put(new THREE.BoxGeometry(.008, height - .134, .015, 1, 16, 1), INK, LOOK.rubber, s * (w - .005), mid - .023, a)
  }
  const mirror = wingMirror(van)
  if (van) {
    b.box(.172, .3, .12, s * 1.026, .793, 1.514, INK, LOOK.rubber, .047)
    b.box(mirror.width, mirror.height, mirror.depth, s * mirror.x, mirror.y, mirror.z, 0x7c93a2, LOOK.metal, .013)
    b.box(.24, .052, .05, s * .973, .702, 1.494, INK, LOOK.rubber, .01)
  } else {
    // The rolled lip of the door skin reaches 8 mm past the nominal
    // width. Leave the face of the rubbing strip proud of that bevel.
    if (distance(b)) b.box(.028, .075, length - .042, s * .885, -.17, z, 0x3e4952, LOOK.rubber, .01)
    else b.put(new THREE.BoxGeometry(.028, .075, length - .042, 1, 1, 6), 0x3e4952, LOOK.rubber, s * .885, -.17, z)
    b.box(.155, .046, .055, s * .817, .392, .553, INK, LOOK.rubber, .01)
    b.box(.212, .134, .133, s * .944, .435, .535, cap, LOOK.gloss, .062)
    b.box(mirror.width, mirror.height, mirror.depth, s * mirror.x, mirror.y, mirror.z, 0x7d91a6, LOOK.metal, .012)
    if (taxi) checks(b, s, true)
  }
}

export function checks(b: Batch, side: number, moving: boolean): void {
  for (let i = 0; i < 12; i++) {
    const z = HATCH.back - .49 + i * .14
    if ((z > HATCH.back && z < HATCH.front) !== moving) continue
    b.box(.02, .09, .137, side * .885, .008 + i % 2 * .09, z, i % 2 ? 0x2b2c38 : 0xf0ead8, LOOK.paint, 0)
  }
}

export class CarDoor {
  readonly side: number
  readonly seat: number
  readonly id: number
  readonly jamb: ReturnType<typeof jamb>
  readonly van: boolean
  readonly pivot = new THREE.Vector3()
  readonly leaf = new THREE.Group()
  readonly handle: THREE.Mesh
  readonly lever: THREE.Mesh
  readonly rail?: THREE.Mesh
  readonly step?: THREE.Mesh
  readonly outer = new THREE.Vector3()
  readonly inner = new THREE.Vector3()
  readonly panel: THREE.Mesh
  private readonly root: THREE.Object3D
  angle = 0
  pull = 0
  release = 0
  changed?: (matrix: THREE.Matrix4) => void
  contact?: InstanceType<typeof RAPIER.Collider>

  /** The closed panel is already part of the hull. Extend that same body
   * into the road only while open, with no change to axle load or inertia. */
  fit(physics: Physics, car: Thing): void {
    const { low, high, front, back } = this.jamb
    const shape = RAPIER.ColliderDesc.cuboid(.08, (high - low) / 2, (front - back) / 2)
      .setDensity(0).setEnabled(false).setCollisionGroups(ORDINARY).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS)
    this.contact = physics.world.createCollider(shape, car.body)
    physics.own(this.contact, { kind: 'thing', thing: car })
  }

  constructor(parent: THREE.Object3D, root: THREE.Object3D, s: number, van: boolean, paint: number, cap: number, taxi: boolean, rear = false) {
    this.seat = rear ? (s > 0 ? 2 : 3) : (s > 0 ? 1 : 0)
    this.id = rear ? 2 * s : s
    this.jamb = jamb(van, rear)
    const { width, front, back, hand, bar, low, high } = jamb(van, rear)
    this.side = s
    this.van = van
    this.root = root
    this.pivot.set(s * (width - .055), 0, front)
    this.outer.set(s * (width + .084), hand, bar)
    this.inner.set(s * (width - .248), rear ? .212 : (low + high) / 2 + .064, (front + back) / 2 + LEVER_Z)
    const body = carPart(`panel:${this.id}:${van}:${paint}:${taxi}`, b => panel(b, s, van, paint, cap, taxi, rear))
    this.handle = prototype(`handle:${s}`, b => {
      for (const e of [-1, 1]) b.box(.117, .033, .035, -s * .054, -.008, e * .091, 0x818591, LOOK.metal, .014)
      b.box(.042, .038, .226, 0, 0, 0, 0xf4e7d4, LOOK.metal, .017)
    })
    this.handle.position.copy(this.outer)
    distantBar(this.handle, .226, 0xf4e7d4, LOOK.metal)
    this.lever = prototype('inside lever', b => b.box(.036, .032, .169, 0, 0, 0, SILVER, LOOK.metal, .013))
    this.lever.position.copy(this.inner)
    distantBar(this.lever, .169, SILVER, LOOK.metal)
    this.panel = body
    this.leaf.add(body, this.handle, this.lever)
    if (van) {
      // A raised loop to take the driver's weight on the cab step.
      this.rail = prototype('cab rail:' + s, b => {
        for (const end of [-1, 1]) {
          b.box(.091, .048, .044, s * .043, 0, end * .1, INK, LOOK.rubber, .014)
          b.box(.036, .04, .036, 0, 0, end * .092, SILVER, LOOK.metal, .01)
        }
        b.cyl(.017, .017, .193, 0, 0, 0, 0xf0ae39, LOOK.paint, 12, { rx: Math.PI / 2 })
      })
      this.rail.position.set(s * .724, .546, 1.035)
      distantBar(this.rail, .193, 0xf0ae39, LOOK.paint)
      this.leaf.add(this.rail)
      this.step = runningBoard(s)
      this.step.visible = false
      parent.add(this.step)
    }
    parent.add(this.leaf)
  }

  /** Transform in sprung chassis space, about the hinge at the leading edge. */
  pose(angle: number, pull = 0, release = 0): void {
    if (this.angle === angle && this.pull === pull && this.release === release) return
    this.angle = angle
    this.pull = pull
    this.release = release
    const leaf = this.leaf
    leaf.rotation.y = -this.side * angle
    leaf.position.copy(this.pivot).applyQuaternion(leaf.quaternion).negate().add(this.pivot)
    this.handle.position.x = this.outer.x + this.side * .032 * pull
    this.lever.rotation.y = -this.side * .39 * release
    this.lever.position.set(0, 0, PIN).applyQuaternion(this.lever.quaternion).add(this.inner)
    this.lever.position.z -= PIN
    leaf.updateMatrix()
    if (this.step) {
      // Slide forward as it extends to keep clear of the front wheel.
      const tucked = 1 - THREE.MathUtils.smoothstep(angle, .42, 1.01)
      this.step.visible = tucked < 1
      this.tread(this.step.position, tucked)
    }
    if (this.contact) {
      this.contact.setEnabled(angle > 0)
      if (angle > 0) {
        const { width, low, high, front, back } = this.jamb
        to.set(this.side * (width - .073), (low + high) / 2, (front + back) / 2).applyMatrix4(leaf.matrix)
        this.contact.setTranslationWrtParent(to)
        this.contact.setRotationWrtParent(leaf.quaternion)
      }
    }
    this.changed?.(leaf.matrix)
    this.root.userData.stir++
  }

  tread(out: THREE.Vector3, tucked: number): THREE.Vector3 {
    return out.set(this.side * (VAN_STEP.x - .451 * tucked), VAN_STEP.y, VAN_STEP.z - .215 * tucked * (2 - tucked))
  }

  /** Take the installed grip position, including travel of the thumb latch. */
  grip(inside: boolean, out: THREE.Vector3, frame: THREE.Quaternion): void {
    const grip = inside ? this.lever : this.handle
    out.copy(grip.position).applyMatrix4(this.leaf.matrix)
    frame.copy(this.leaf.quaternion).multiply(grip.quaternion).multiply(spin.setFromAxisAngle(UP, this.side * (inside ? -1 : 1) * Math.PI / 2))
  }

  /** Latch edge path for testing clearance before committing to either door. */
  edge(angle: number, out: THREE.Vector3): THREE.Vector3 {
    const { width, back } = this.jamb
    return out.copy(to.set(this.side * width, 0, back).sub(this.pivot).applyAxisAngle(UP, -this.side * angle)).add(this.pivot)
  }
}
