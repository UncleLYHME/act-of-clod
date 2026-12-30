import * as THREE from 'three'
import { clamp, lerp } from '../core/math.ts'
import { jamb, tray, VAN_STEP, type CarDoor } from '../world/car-door.ts'
import { Reach } from './reach.ts'
import { driving, riding, DRIVER_SIZE, SEAT_DROP } from './steering.ts'
import type { Pose } from './pose.ts'

const ease = THREE.MathUtils.smoothstep, up = new THREE.Vector3(0, 1, 0)
const ankle = new THREE.Vector3(), along = new THREE.Vector3(), pole = new THREE.Vector3()
const joint = new THREE.Quaternion()
const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3()
const basis = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion()
type Triple = readonly [number, number, number]
const mix = (a: Triple, b: Triple, k: number): Triple => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]
const lift = (t: number, start: number, end: number) => Math.sin(Math.PI * ease(t, start, end))

/** Lift the fingertips before pulling back from the bar. The wrist
 * stays square to the handle even as it turns with the door. */
function liftHand(reach: Reach, height: number, out: number, amount = 1): void {
  const free = 1 - reach.curl
  reach.at.addScaledVector(y.set(0, height, out * free).applyQuaternion(reach.frame), amount * free)
}

/** The ankle is in the pelvis frame. Point the kneecap forward and a
 * little out as the shoe clears the sill, even during the quarter turn. */
function plant(at: THREE.Vector3, sign: number, out: number, height: number, roll: number, spring: number, sole: number): { thigh: Triple; knee: number; pitch: number } {
  along.copy(at).sub(x.set(.1 * sign, -.08, 0))
  // Ease out of full extension at toe-off. An abrupt length clamp
  // produces a large change of knee angle in a single frame.
  const length = along.length()
  // A thick sole brings the ankle closer to the hip as the other
  // leg comes up. Let the supporting knee fold over the step.
  const d = clamp(length, .31 - .65 * sole, .769) - spring * .022 * Math.max(0, 1 - Math.abs(length - .769) / .088) ** 2
  along.normalize()
  pole.set(sign * out, .56, 1)
  pole.addScaledVector(along, -pole.dot(along)).normalize()
  const projection = (.36 ** 2 + d ** 2 - .41 ** 2) / (2 * d)
  const offset = Math.sqrt(Math.max(0, .36 ** 2 - projection ** 2))
  y.copy(along).multiplyScalar(-projection).addScaledVector(pole, -offset).normalize()
  x.crossVectors(y, pole).normalize()
  z.crossVectors(x, y)
  q.setFromRotationMatrix(basis.makeBasis(x, y, z))
  // Blend back to the seat without crossing an Euler wrap at a bent hip.
  e.setFromQuaternion(q, 'XYZ')
  const knee = Math.acos(clamp((d ** 2 - .36 ** 2 - .41 ** 2) / (2 * .36 * .41), -1, 1))
  const vertical = x.copy(up).applyQuaternion(q.invert())
  let pitch = clamp(Math.atan2(vertical.z, vertical.y) - knee, -1.16, 1.16)
  if (roll) {
    // When the knee straightens, the ankle can no longer meet its target.
    // Pivot on the front of the sole using the actual reach of the leg.
    const rise = height - .08 + along.y * d - .0825 * Math.abs(vertical.x)
    const radius = Math.hypot(.21, .071 + sole) * Math.hypot(vertical.y, vertical.z)
    pitch += roll * Math.max(0, Math.asin(clamp(rise / radius, 0, .96)) - Math.atan2(.071 + sole, .21))
  }
  return { thigh: [e.x, sign * e.y, sign * e.z], knee, pitch }
}

/** Offset from the seated pelvis in the doll's unscaled frame. The
 * centre pocket is fixed to the cab even during a passenger-side slide. */
export class CaseSlot {
  readonly offset = new THREE.Vector3()
  turn = 0
  down = 0

  /** Swing the case round the hip when both palms are spoken for. */
  back(weight: number, left = false): void {
    const k = ease(weight, 0, .83), side = left ? 1 : -1
    this.offset.set(side * .348 * (1 - k), -.19 + .43 * k, -.05 - .12 * k - .14 * Math.sin(Math.PI * k))
    this.down = k
    this.turn = Math.PI * .5 * k
  }
  place(van: boolean, seat: Triple, x: number, y: number, z: number, down = 1): this {
    const well = tray(van)
    this.down = down
    const at = lerp(seat[1] - .011, well.y + .434 * DRIVER_SIZE, down)
    const centre = lerp(well.z, -.464, ease(-z, .149, .681))
    this.offset.set(-x, at - y, centre - z).divideScalar(DRIVER_SIZE)
    return this
  }
}

/** Travel distances in the sprung frame. 0 stands on the kerb, 1 sits
 * in the chosen seat. An obstructed exit can add a slide across the row. */
export class Boarding {
  readonly pelvis = new THREE.Vector3()
  readonly facing = new THREE.Quaternion()
  readonly ankles: [number, number] = [0, 0]
  /** A van step needs a level sole even while the shin is tilted sideways. */
  readonly soles = [new THREE.Quaternion(), new THREE.Quaternion()] as const
  readonly reach = new Reach()
  private readonly other = new Reach()
  left = false
  bracing = false
  get feet(): readonly [number, number] | readonly [THREE.Quaternion, THREE.Quaternion] {
    return this.onStep ? this.soles : this.ankles
  }
  private onStep = false
  readonly carrying: boolean
  readonly begin: number
  /** A paving obstruction can stop the door short of a full swing. */
  arc = 1.36
  scale = 1
  /** The hand lets go once the case is between the two front seats. */
  private readonly slot = new CaseSlot()
  stowed?: CaseSlot
  caseTurn?: number
  readonly door: CarDoor
  readonly seat: Triple
  readonly start = new THREE.Vector3()
  readonly end: number

  constructor(door: CarDoor, seat: Triple, ground: number, carrying = true, leaving = false) {
    this.carrying = carrying
    this.door = door
    this.begin = carrying && door.side < 0 && !leaving ? -.214 : 0
    this.seat = seat
    this.end = Math.sign(seat[0]) === door.side ? 1.065 : 1.21
    const { width, bar } = door.jamb
    this.start.set(door.side * (width + .445), ground, bar - .273)
    this.reach.side = door.side === 1 ? 'L' : 'R'
  }

  /** Independent latch travel precedes any rotation. */
  swing(t: number, leaving = false): void {
    const open = ease(t, .169, .399) * (1 - ease(t, .705, .94))
    const pull = leaving ? 0 : ease(t, .108, .166) * (1 - ease(t, .211, .282))
    const release = leaving ? ease(t, .803, .894) * (1 - ease(t, .948, .982)) : 0
    this.door.pose(open * this.arc, pull, release)
  }

  /** After the cabin has moved or sprung back, take the grip in its new
   * world position. The same sample animates the step in or out. */
  sample(t: number, p: THREE.Vector3, rotation: THREE.Quaternion, steer: number, extra = 0, aside = 0): Pose {
    const { door, start, seat, reach } = this, s = door.side
    const { width, low } = door.jamb, floor = start.y
    const drive = seat[0] < 0 && door.seat < 2 ? driving(steer, seat, door.van) : riding(door.seat > 1)
    const lower = ease(t, .02, .113) * (1 - ease(t, .254, .387)), step = ease(t, .163, .32)
    // Keep the shoulders back until the hips are past the trailing edge.
    const tight = ease(1.32 - this.arc, 0, .564)
    const turn = ease(t, .315, .572), enter = ease(t, door.van ? .408 : .38, .663)
    const close = ease(t, .708, .916), across = this.end > 1.1 ? ease(t, .973, this.end) : 0
    const duck = lift(t, .344, .74), wheel = ease(t, this.end - .086, this.end)
    this.scale = lerp(1, DRIVER_SIZE, ease(t, .371, .677))
    this.left = this.carrying && s < 0 && t >= -.102
    const yaw = -s * (Math.PI / 2 * (1 - turn) - .14 * lift(t, .495, .879))
    // Carry it lengthways beside the leg. Turn the handle across the
    // belt while both hands are on it, then clear the other knee.
    const passing = this.begin < 0 ? ease(t, -.212, -.143) + ease(t, -.053, .063) : this.left ? 2 : 0
    this.caseTurn = Math.PI / 2 * passing - yaw * ease(t, .264, .389)
    const outside = Math.abs(start.x) + .242 * step - .245 * turn
    const onSeat = lerp(width - .05, Math.abs(seat[0]), close)
    const lateral = lerp(lerp(outside, onSeat, enter) * s, seat[0], across)
    // Lean before pushing off the cushion. Both knees clear the case
    // while the head stays under the roof on the way across the console.
    const scoot = this.end > 1.1 ? ease(t, 1.004, 1.059) * (1 - ease(t, 1.124, 1.18)) : 0
    const dip = this.end > 1.1 ? ease(t, .972, 1.047) * (1 - ease(t, 1.142, 1.203)) : 0
    const standing = floor + .916 - (door.van ? .029 : .185) * lower - .046 * lift(t, .135, .391)
    const rise = door.van ? ease(t, .358, .612) : enter
    const crouch = (door.van ? .032 : .136) * duck
    const height = lerp(lerp(standing, seat[1] - SEAT_DROP, rise) - crouch + .11 * scoot, floor + .867, aside)
    const back = ((door.van ? .21 : .25) + .018 * tight) * step
    const glide = door.van ? ease(t, .35 + .051 * tight, .623 + .023 * tight) : ease(t, .319 + .071 * tight, .586 + .029 * tight)
    const forward = lerp(start.z - back, seat[2] + .048, glide) - .048 * close - .87 * aside
    this.onStep = door.van && t > .32 && t < .846
    const hip = this.pelvis.set(lateral, height, forward)
    this.stowed = this.carrying && t >= .926 ? this.slot.place(door.van, seat, lateral, height, forward, ease(t, .926, 1.036)) : undefined
    const leg = (sign: number): { thigh: Triple; knee: number } => {
      const first = sign !== s, advance = first ? ease(t, .323, .567) : ease(t, .54, .78)
      const weight = first ? ease(t, .636, .81) : ease(t, .761, .916)
      const stepBack = first ? ease(t, .13, .24) : ease(t, .214, .335)
      const high = first ? lift(t, .323, .567) : lift(t, .54, .78)
      const shift = first ? lift(t, .13, .24) : lift(t, .214, .335)
      const push = first ? 0 : door.van ? ease(t, .37, .44) : ease(t, .423, .559)
      const heelX = start.x + s * (.235 * stepBack - (door.van ? .027 : .1) * push)
      const heelZ = start.z + sign * s * .109 - .151 * stepBack + (door.van ? .03 : .07) * push
      let shoeX = lerp(heelX, lateral + sign * .1 * this.scale, advance)
      let shoeZ = lerp(heelZ, seat[2] + .414, advance)
      // As weight rolls onto the outside edge, lift the heel by the
      // thickness of the sole before bringing the trailing leg through.
      const heel = .009 * ease(t, .083, .208) + (first ? 0 : .018 * lift(t, .373, .635))
      let shoeY = lerp(floor + .071 + heel, low + .069, advance) + high * .314 + shift * .085
      if (door.van) {
        // Climb from the kerb onto the tread, plant the foot, then bring
        // the other leg in. No knee has to pass through the wheel arch.
        const on = first ? ease(t, .37, .445) : ease(t, .477, .544)
        const liftOn = first ? ease(t, .312, .407) : ease(t, .421, .512)
        const off = first ? ease(t, .575, .685) : ease(t, .631, .789)
        const liftOff = first ? ease(t, .516, .617) : ease(t, .566, .723)
        const onBoard = VAN_STEP.x + (first ? -.068 : .074)
        shoeX = lerp(lerp(heelX, s * onBoard, on), lateral + sign * .1 * this.scale, off)
        const toe = lerp(heelZ, VAN_STEP.z + (first ? .063 : .084), first ? ease(t, .327, .441) : on)
        shoeZ = lerp(toe, seat[2] + .414, first ? ease(t, .516, .65) : ease(t, .551, .775))
        const tread = VAN_STEP.y + this.scale * .074
        shoeY = lerp(lerp(floor + .071 + heel, tread, liftOn), low + .077, liftOff) + shift * .085 +
          .101 * (first ? lift(t, .312, .431) : lift(t, .431, .536)) + .026 * Math.sin(off * Math.PI)
      }
      // Shuffle towards the rear wheel to let the motorist pass. Each
      // shoe stays planted while the other catches up, in both directions.
      if (aside) {
        const lead = sign > 0 ? 0 : .25
        const stride = ease(aside, lead + .06, lead + .25) + ease(aside, lead + .5, lead + .75)
        shoeZ -= .435 * stride
        // Finish the step back first, leaving the outer edge of the
        // trailing shoe on the road as the ankle rolls sideways.
        shoeY += .092 * Math.abs(Math.sin(Math.PI * stride)) - shift * .055 * ease(aside, 0, .06)
      }
      ankle.set(shoeX, shoeY + extra * this.scale, shoeZ).sub(hip).applyAxisAngle(up, -yaw).divideScalar(this.scale)
      const roll = first ? 0 : ease(t, .336, .4) * (1 - (door.van ? ease(t, .421, .475) : ease(t, .54, .622)))
      const spring = door.van ? ease(t, .417, .437) * (1 - ease(t, .48, .516)) : 0
      const planted = plant(ankle, sign, .055 + (door.van ? .16 : .48) * high, (hip.y - floor) / this.scale, roll, spring, extra)
      const i = sign > 0 ? 0 : 1
      const thigh = mix(planted.thigh, drive.thigh, weight), knee = lerp(planted.knee, drive.knee, weight)
      this.ankles[i] = lerp(planted.pitch, 0, weight)
      if (!this.onStep) return { thigh, knee }
      // Rotate against the shin until each shoe has left the tread. Its
      // heading stays fixed while the body turns towards the windscreen.
      const flat = first ? ease(t, .32, .404) * (1 - ease(t, .626, .766)) : ease(t, .439, .549) * (1 - ease(t, .709, .846))
      const sole = this.soles[i].setFromEuler(e.set(this.ankles[i], 0, 0))
      if (flat) {
        const point = -s * (first ? .14 : .29) * (1 - ease(t, .572, .69))
        q.setFromEuler(e.set(thigh[0], sign * thigh[1], sign * thigh[2]))
          .multiply(joint.setFromEuler(e.set(knee, 0, 0))).invert().multiply(joint.setFromAxisAngle(up, point - yaw))
        sole.slerp(q, flat)
      }
      return { thigh, knee }
    }
    const left = leg(1), right = leg(-1)
    const bend = lower * (door.van ? .135 : .266)
    const lean = ease(t, .515, .697) * (1 - ease(t, .8, .971)) * (1 - .5 * tight)
    const tuck = lift(t, .24, .675)
    // Let the case hang clear of the heel, then trail behind the knee
    // until the carrying wrist comes around the rear door post.
    const trail = lift(t, .34, .544)
    const spread = .05 * lift(t, .094, .31) - .026 * trail
    // Brace with the free hand while the other closes the door. On the
    // passenger side the rim stays out of reach until after sliding across.
    const brace = this.end < 1.1 ? ease(t, .712, .915) : wheel
    const pose: Pose = {
      waist: mix([.03 + .19 * dip + bend + duck * ((door.van ? .137 : .34) - .35 * tight * ease(t, .439, .571)) + lean * .31,
        -.18 * s * lean, -.58 * dip + s * (.065 * lower - .28 * lean + (.085 - .21 * tight) * duck)], drive.waist, wheel),
      neck: mix([.072 + .21 * dip + .11 * lower + .24 * duck, s * (.24 * lower + .56 * lean) - .83 * aside, s * .15 * duck], drive.neck, wheel),
      arm: mix([-.34 * turn + (s > 0 ? tuck * .65 : .21 * trail), .12, .156 + .05 * duck + (s < 0 ? spread - .42 * tight * tuck : 0)], drive.arm, brace),
      elbow: lerp(-.34 - .8 * turn + (s < 0 ? .11 * trail : 0), drive.elbow, brace), ...left,
      right: { ...right, arm: mix([-.3 * turn + (s < 0 ? tuck * .61 : .21 * trail), .06, .169 + .05 * duck + (s > 0 ? spread - .42 * tight * tuck : 0)], drive.right?.arm ?? drive.arm, wheel),
        elbow: lerp(-.19 - .91 * turn + (s > 0 ? .11 * trail : 0), drive.right?.elbow ?? drive.elbow, wheel) },
    }
    this.pelvis.applyQuaternion(rotation).add(p)
    this.facing.copy(rotation).multiply(q.setFromAxisAngle(up, yaw))
    const inside = t > .5
    reach.weight = ease(t, .008, .089) * (1 - ease(t, .991, 1.055)) * (1 - ease(aside, 0, .32))
    reach.align = ease(t, this.begin < 0 ? -.056 : .014, .077) * (1 - ease(t, .974, 1.055))
    reach.curl = ease(t, .073, .105) * (1 - ease(t, .971, 1.009))
    reach.trail = ease(t, .18, .245) * (1 - ease(t, .38, .5))
    // Trail the elbow as the hand drops from the rail to the latch.
    if (door.van) reach.trail += .37 * lift(t, .51, .74)
    reach.scale = this.scale
    door.grip(inside, reach.at, reach.frame)
    // Arrive above the bar before curling the fingers round it. Lift
    // clear of the inside catch on the way to the wheel.
    if (t < .105 && this.begin === 0 && door.van) {
      // Bring the hand up from the thigh on the outside of the high
      // van pull. On the road the hand has further to rise than on a kerb.
      reach.weight = ease(t, 0, .044)
      liftHand(reach, .079, .235)
      reach.at.y = lerp(floor + .78, reach.at.y, ease(t, 0, .074))
    } else if ((t < .105 && this.begin === 0) || t > .971) liftHand(reach, .088, .136)
    // Let go on the outside, come around the edge of the open panel,
    // then let the inside grab rail take the weight of the climb.
    this.bracing = !!door.rail && t > .25 && t < .695
    if (door.rail && this.bracing) {
      const rail = door.rail.position
      const end = jamb(true).back - .157
      const slide = ease(t, .25, .324), wrap = ease(t, .291, .356)
      const take = ease(t, .323, .413), leave = ease(t, .589, .695)
      const along = lerp(lerp(door.outer.z, end, slide), rail.z, take)
      reach.at.set(lerp(door.handle.position.x, rail.x, wrap), lerp(door.outer.y, rail.y, slide), along)
        .lerp(door.lever.position, leave).applyMatrix4(door.leaf.matrix)
      reach.frame.copy(door.leaf.quaternion).multiply(q.setFromAxisAngle(up, s * Math.PI * (.5 + wrap)))
      reach.curl = Math.max(1 - ease(t, .25, .282), ease(t, .375, .413) * (1 - ease(t, .589, .623)), ease(t, .653, .695))
    } else if (!door.van && t > .25 && t < .695) {
      // Lead the elbow around the rear edge. With a kerbside obstruction
      // the door is still close to the ribs until the hips reach the seat.
      const out = ease(t, .25, .332), wrap = ease(t, .297, .403), take = ease(t, .396, .655)
      const edge = door.jamb.back - .164
      const around = lerp(door.handle.position.x, s * (.35 + .12 * tight), wrap)
      reach.at.set(around, lerp(door.outer.y, .113, wrap) + .119 * lift(t, .25, .393), lerp(door.outer.z, edge, out))
        .lerp(door.lever.position, take).applyMatrix4(door.leaf.matrix)
      reach.curl = Math.max(1 - ease(t, .25, .282), ease(t, .605, .655))
      reach.frame.copy(door.leaf.quaternion).multiply(q.setFromAxisAngle(up, s * Math.PI * (.5 + wrap)))
    }
    if (t > .25 && t < .695) {
      // Let the palm turn freely around the trailing edge, then clear
      // the lip of the door pocket on the approach to the inside grip.
      const leave = 1 - ease(t, .29, door.van ? .328 : .365)
      const take = door.van ? ease(t, .325, .361) : ease(t, .406, .605)
      liftHand(reach, .075 * leave + .077 * take, .102 * leave + .112 * take)
      const ready = door.van ? ease(t, .342, .399) : ease(t, .512, .64)
      reach.align = 1 - .67 * ease(t, .261, .297) * (1 - ready)
    }
    reach.at.applyQuaternion(rotation).add(p)
    reach.frame.premultiply(rotation)
    reach.other = undefined
    // Lift the case over the leading knee, clear the back edge of the
    // opening, then lower it between the seats. The other hand is busy
    // on the moving door. Reverse the same path when getting out.
    if (t > .211 && t < 1.058) {
      const free = this.other, van = door.van
      const raise = ease(t, .226, .401), push = ease(t, .289 + .026 * tight, .482 + .007 * tight)
      const above = van ? .78 : .711
      const carry = lerp(floor + .658, above, raise)
      const side = lerp(width + .62, width + .116, raise)
      const ahead = lerp(start.z - .536, seat[2] + .071, push) - .87 * aside
      const inwards = ease(t, .426, .583), tuck = ease(t, .456, .617)
      // With empty hands the arm can go directly to the steering wheel.
      const lower = this.carrying ? ease(t, .828, .926) : 0
      const store = this.carrying ? ease(t, .73, .902) : 0
      const x = lerp(lerp(side, van ? .477 : .384, inwards), van ? .006 : .003, store)
      const y = lerp(lerp(carry, van ? .724 : .373, tuck), seat[1] - .003, lower)
      const z = lerp(ahead, (door.seat > 1 ? -.464 : tray(van).z) - .012, store) + (van ? .037 : .012) * lift(t, .364, .604)
        + (this.carrying ? .118 * lift(t, .735, .929) : 0)
      free.at.set(s * x, y, z).applyQuaternion(rotation).add(p)
      free.side = s > 0 ? 'R' : 'L'
      free.scale = this.scale
      free.weight = ease(t, .211, .32) * (1 - (this.carrying ? ease(t, .926, 1.058) : ease(t, .664, .87)))
      free.curl = 0
      free.handoff = 'lift'
      free.trail = ease(t, .223, .459) * (1 - ease(t, .517, .682))
      reach.other = free
    }
    if (this.begin < 0 && t < .105) {
      this.other.scale = 1
      this.other.handoff = undefined
      this.other.curl = 0
      this.other.side = 'L'
      // Pass the case in front of the belt, then go directly from that
      // grip to the latch. Both wrists meet before the case changes hands.
      const take = ease(t, this.begin, -.111), give = ease(t, -.088, .065)
      const centre = ankle.set(0, .071, .282).applyQuaternion(this.facing).add(this.pelvis)
      const useDoor = ease(t, -.084, .067)
      this.other.at.copy(centre)
      this.other.weight = take * (1 - give)
      reach.at.lerp(centre, 1 - useDoor)
      reach.at.y += .08 * lift(t, -.062, .085)
      liftHand(reach, .079, .146, ease(t, -.05, .022))
      reach.weight = take
      reach.other = this.other
    }
    return pose
  }
}
