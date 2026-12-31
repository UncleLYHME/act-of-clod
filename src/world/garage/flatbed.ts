import * as THREE from 'three'
import { Batch, prototype } from '../../gfx/batch.ts'
import { keepWithParent } from '../../gfx/pool.ts'
import type { Contact } from '../../gfx/contact.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Thing } from '../../physics/thing.ts'
import { roadWheel } from '../axles.ts'
import { REPAIRS } from '../layout.ts'

const BLUE = 0x13577b, INK = 0x223545, YELLOW = 0xffb32b, PAPER = 0xfff0d2
const STEEL = 0xa2b2bb, TYRE = 0x252638, RED = 0xc63125
const smooth = THREE.MathUtils.smoothstep
const axle = new THREE.Vector3(1, 0, 0), flat = { rz: Math.PI / 2 }
const LENGTH = 5.48
export const UNLOAD = 3.56

/** The tow truck stands in the exit lane, with the cab facing
 * the fair. Local Z starts at the middle of the lift. */
function carrier(root: THREE.Group): THREE.Mesh[] {
  const b = new Batch(), lights: THREE.Mesh[] = []
  b.box(1.733, .226, 5.93, 0, .571, 8.64, INK, LOOK.metal, .023)
  b.box(2.115, .994, 1.791, 0, 1.068, 10.9, YELLOW, LOOK.gloss, .106)
  b.box(2.034, 1.152, 1.691, 0, 1.891, 10.873, BLUE, LOOK.gloss, .126)
  b.box(2.118, .142, 1.788, 0, 2.462, 10.88, PAPER, LOOK.gloss, .056)
  b.box(1.926, .792, .158, 0, 1.967, 11.658, INK, LOOK.gloss, .072, { rx: -.107 })
  b.box(2.182, .296, .252, 0, .552, 11.736, BLUE, LOOK.metal, .047)
  b.box(1.332, .412, .153, 0, 1.014, 11.747, TYRE, LOOK.rubber, .026)
  for (let j = -1; j <= 1; j++) b.box(1.28, .034, .044, 0, 1.014 + .116 * j, 11.824, STEEL, LOOK.metal)
  b.box(.84, .081, .116, 0, 2.574, 10.941, INK, LOOK.metal)
  b.box(1.411, .486, .075, 0, 1.928, 10.015, INK, LOOK.rubber, .034)
  b.box(1.359, .431, .073, 0, 1.928, 10.002, 0x385b6e, LOOK.gloss, .034)
  b.pipe([[.54, 2.512, 10.36], [.54, 2.671, 10.36], [.54, 3.165, 10.144]], .013, INK, LOOK.metal)
  b.box(1.811, .09, 3.23, 0, .743, 8.211, STEEL, LOOK.metal, .031)
  for (let j = -3; j <= 3; j++) b.box(.031, .582, .083, j * .212, 1.92, 9.941, STEEL, LOOK.metal, .009)
  for (const e of [-1, 1]) {
    const side = 1.061 * e
    b.box(.061, 1.162, 1.482, side, 1.331, 10.873, YELLOW, LOOK.paint, .022)
    b.box(.071, .754, 1.317, side, 1.951, 10.908, INK, LOOK.gloss, .034)
    b.box(.081, .675, 1.16, side, 1.968, 10.924, 0x34505b, LOOK.gloss, .038)
    b.box(.094, .589, .043, side, 1.97, 11.198, INK, LOOK.rubber)
    b.box(.091, .037, .63, side, 2.11, 10.813, 0x637785, LOOK.gloss, 0, { rx: -.21 })
    b.box(.088, .021, .431, side, 2.05, 10.728, 0x526a7b, LOOK.gloss, 0, { rx: -.21 })
    b.box(.081, .12, 1.472, side + .005 * e, 1.376, 10.876, PAPER, LOOK.matte)
    b.box(.105, .232, 1.467, side, 1.217, 10.874, BLUE, LOOK.gloss)
    const name = sign(['RECOVERY'], 1.264, .204, { bg: '#13577b', ink: '#ffeec7', res: 164 })
    name.position.set(1.116 * e, 1.217, 10.874)
    name.rotation.y = e * Math.PI / 2
    root.add(name)
    b.box(.16, .17, .47, side * .945, .524, 10.208, STEEL, LOOK.metal, .019)
    for (let j = 0; j < 5; j++) b.box(.056, .043, .186, side + .024 * e, .582, 8.258 + j * .214, STEEL, LOOK.metal, .01, { rx: .295 })
    b.box(.091, .326, .942, side - .042 * e, .339, 9.478, INK, LOOK.metal, .019)
    b.cyl(.13, .13, .691, side - .076 * e, .387, 9.634, STEEL, LOOK.metal, 12, { rx: Math.PI / 2 })
    b.box(.119, .061, .258, side, 1.47, 10.378, INK, LOOK.rubber, .018)
    b.box(.321, .235, .063, e * .865, .973, 11.78, PAPER, LOOK.lamp, .021)
    b.box(.127, .36, .207, 1.284 * e, 1.952, 11.542, INK, LOOK.metal, .043)
    b.box(.31, .05, .051, 1.16 * e, 1.86, 11.54, TYRE, LOOK.metal)
    b.box(.372, .444, 1.538, .872 * e, .428, 8.732, BLUE, LOOK.metal, .031)
    b.box(.071, .075, .245, 1.054 * e, .481, 8.731, STEEL, LOOK.metal, .008)
    b.box(.51, .177, .241, .42 * e, 2.688, 10.941, 0xde6513, LOOK.gloss, .049)
    const glow = keepWithParent(new Batch().box(.493, .151, .254, .42 * e, 2.697, 10.941, 0xffda55, LOOK.lamp, .035).mesh(false))
    lights.push(glow)
    root.add(glow)
    for (const z of [6.432, 7.377, 10.973]) {
      const wheel = roadWheel(.396)
      wheel.position.set(.987 * e, .416, z)
      root.add(wheel)
      b.box(.341, .078, .943, e * .971, .855, z, TYRE, LOOK.rubber, .027)
      b.box(.289, .389, .037, e * .977, .365, z - .441, TYRE, LOOK.rubber)
    }
  }
  root.add(b.mesh())
  return lights
}

function ramp(): THREE.Mesh {
  const b = new Batch()
  b.box(2.292, .095, LENGTH, 0, -.049, LENGTH / 2, INK, LOOK.metal, .021)
  for (const e of [-1, 1]) {
    b.box(.682, .02, LENGTH, e * .712, -.009, LENGTH / 2, STEEL, LOOK.metal)
    b.box(.083, .159, LENGTH, e * 1.152, .008, LENGTH / 2, BLUE, LOOK.metal, .011)
    b.box(.112, .076, .114, e * 1.156, .043, .056, RED, LOOK.glow)
    for (let i = 0; i < 13; i++) {
      b.box(.016, .053, .291, 1.193 * e, .03, .23 + .412 * i, i % 2 ? PAPER : YELLOW, LOOK.paint)
      b.box(.376, .011, .069, .712 * e, .002, .23 + .412 * i, INK, LOOK.metal)
    }
    b.box(.091, .936, .091, e * 1.134, .46, LENGTH - .069, BLUE, LOOK.metal, .012)
  }
  for (const y of [.51, .914]) b.box(2.26, .071, .075, 0, y, LENGTH - .069, STEEL, LOOK.metal, .012)
  b.box(.876, .117, .43, 0, .058, LENGTH - .269, BLUE, LOOK.metal)
  b.cyl(.166, .166, .489, 0, .222, LENGTH - .248, STEEL, LOOK.metal, 16, flat)
  for (const e of [-1, 1]) b.cyl(.23, .23, .068, e * .261, .222, LENGTH - .248, YELLOW, LOOK.metal, 12, flat)
  return b.mesh()
}

/** A low pair of roller skates takes the weight on each bare hub.
 * The saddle stays under the disc while the rollers follow the ramp. */
function skate(): THREE.Mesh {
  return prototype('recovery skate', b => {
    b.box(.267, .09, .49, 0, .115, 0, YELLOW, LOOK.paint, .016)
    b.box(.192, .061, .254, 0, .17, 0, TYRE, LOOK.rubber, .014)
    for (const e of [-1, 1]) {
      b.box(.184, .091, .055, 0, .187, e * .124, RED, LOOK.paint, .013, { rx: e * .438 })
      for (const side of [-1, 1]) {
        b.cyl(.067, .067, .061, .114 * side, .067, .161 * e, TYRE, LOOK.rubber, 12, flat)
        b.cyl(.036, .036, .066, .116 * side, .067, .161 * e, STEEL, LOOK.metal, 10, flat)
      }
    }
  })
}

/** The car rolls nose up until the back wheels reach the paving.
 * Sample the deck at both axles so the front comes down separately. */
export class Flatbed {
  readonly root = new THREE.Group()
  private readonly lights = carrier(this.root)
  private readonly bed = ramp()
  private readonly cable = new Batch().cyl(.017, .017, 1, 0, 0, 0, TYRE, LOOK.metal, 7).mesh()
  private readonly car = new THREE.Vector3()
  private readonly turn = new THREE.Quaternion()
  private readonly drum = new THREE.Vector3()
  private readonly hook = new THREE.Vector3()
  private readonly focus = new THREE.Vector3()
  private readonly skates = Array.from({ length: 4 }, skate)
  private readonly offset = new THREE.Vector3()
  private rolled = 0

  constructor() {
    this.root.name = 'Rear End Recovery'
    this.root.position.set(REPAIRS.x, 0, REPAIRS.z)
    this.root.add(this.bed, this.cable, ...this.skates)
  }

  draw(t: Thing, time: number, dt: number, camera: THREE.PerspectiveCamera, calm: boolean): void {
    const { root, lights, bed, cable, car, turn, drum, hook } = this
    const a = t.spec.axles!
    for (const [i, light] of lights.entries()) light.visible = calm || Math.floor(time * 3) % 2 === i
    const out = smooth(time, .02, 1.05), roll = smooth(time, 1.095, 3.119)
    const pitch = .219 * out, drop = 1.012 - .968 * out, tail = 4.271 - 2.543 * out
    bed.rotation.x = -pitch
    bed.position.set(0, drop, tail)
    const z = (tail + LENGTH / 2 * Math.cos(pitch)) * (1 - roll)
    const deck = (s: number) => s < tail ? .021 + (drop - .021) * smooth(s, tail - .18, tail) : drop + (s - tail) * Math.tan(pitch)
    const front = deck(z + a.base / 2), back = deck(z - a.base / 2)
    turn.setFromAxisAngle(axle, -Math.atan2(front - back, a.base))
    car.set(0, a.truck ? .83 : .68, 0).applyQuaternion(turn)
    car.add(this.focus.set(0, (front + back) / 2, z))
    // Until the pawl releases, the load moves with the bed. Only
    // winching off it should add distance to the wheel rotations.
    const travel = roll * (LENGTH / 2 + 1.728)
    if (roll) a.draw(this.rolled - travel, 0, dt)
    this.rolled = travel
    for (const [i, support] of this.skates.entries()) {
      const hub = a.hubs[i]!
      support.visible = hub.visible
      if (!support.visible) continue
      const at = support.position.copy(hub.position).applyQuaternion(turn).add(car)
      const angle = smooth(at.z, tail - .16, tail + .16) * pitch
      // Offset the rollers along the ramp normal, not world up.
      at.z += (a.truck ? .38 : .34) * Math.sin(angle)
      at.y = deck(at.z)
      support.rotation.x = -angle
      support.scale.y = a.truck ? 1.042 : .98
    }
    drum.set(0, .31, LENGTH - .293).applyQuaternion(bed.quaternion).add(bed.position)
    hook.set(0, -.18, a.truck ? 1.988 : 1.791).applyQuaternion(turn).add(car)
    cable.position.lerpVectors(drum, hook, .5)
    cable.scale.y = drum.distanceTo(hook)
    cable.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, drum.sub(hook).normalize())
    t.carried(car.add(root.position), turn)
    this.view(camera, calm, .224 * out + .776 * roll)
  }

  view(camera: THREE.PerspectiveCamera, calm: boolean, progress: number): void {
    const { root } = this
    // Look from the side of the winch. Coming in from the opposite
    // side puts a lift post and the tyre rack directly over the car.
    const move = calm ? .42 : progress
    const d = Math.max(1, .82 / camera.aspect)
    this.focus.set(0, 1.57 - .462 * move, 7.376 - 7.212 * move).add(root.position)
    this.offset.set(-7.734 + 3.378 * move, 3.31 - 1.338 * move, 9.193 - 4.014 * move)
    if (calm) this.offset.set(-9.617, 4.495, 9.591)
    // A phone's pull-back can put the lens inside the next row of
    // shops. Keep the shot inside the yard and widen the lens instead.
    const distance = root.position.x === REPAIRS.x ? d : Math.min(d, 7.25 / Math.abs(this.offset.x))
    camera.position.copy(this.offset).add(root.position).sub(this.focus).multiplyScalar(distance).add(this.focus)
    camera.lookAt(this.focus)
    const tan = Math.min(Math.tan(79 * Math.PI / 360), .455 * Math.max(1, 1.43 / camera.aspect))
    camera.fov = 2 * Math.atan(tan * d / distance) * 180 / Math.PI
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  shade(contact: Contact, t: Thing): void {
    const { bed, root, car, turn, offset } = this
    const ground = (x: number, z: number) => offset.set(x, .035, z).add(root.position)
    contact.onDeck(ground(0, 8.891), 0, 3.49, 8.25, 1)
    for (const e of [-1, 1]) for (const z of [6.432, 7.377, 10.973]) {
      contact.onDeck(ground(.987 * e, z), 0, .732, .976, 1.18)
    }
    // Clip the length at the tail as the back wheels leave the bed.
    const tail = root.position.z + bed.position.z, slope = Math.cos(bed.rotation.x)
    const shade = (x: number, z: number, w: number, l: number, k: number) => {
      const close = Math.max(0, (z - tail) / slope - l / 2)
      const far = Math.min(LENGTH, (z - tail) / slope + l / 2)
      if (close >= far) return
      offset.set(x, .018, (close + far) / 2).applyQuaternion(bed.quaternion).add(bed.position).add(root.position)
      contact.onDeck(offset, bed.rotation.x, w, far - close, k * smooth(far - close, 0, l / 2))
    }
    shade(0, car.z, 2.37, 5.87, 1.2)
    for (const [i, tyre] of t.spec.axles!.tyres.entries()) {
      const support = this.skates[i]!
      const z = support.visible ? support.position.z + root.position.z : offset.copy(tyre.position).applyQuaternion(turn).z + car.z
      if (support.visible && z < tail) contact.onDeck(ground(tyre.position.x, z - root.position.z), 0, .531, .872, 1.18)
      shade(tyre.position.x, z, .565, .894, 1.4)
    }
  }
}
