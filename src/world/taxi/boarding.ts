import * as THREE from 'three'
import { Boarding } from '../../actor/boarding.ts'
import { clears, swingDoor } from '../../actor/car-doorway.ts'
import { SEAT_DROP } from '../../actor/steering.ts'
import { clamp, lerp, wrap } from '../../core/math.ts'
import { FEET, type Actor } from '../../life/actor.ts'
import type { Figure, Look } from '../../life/crowd.ts'
import { RAPIER } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'
import type { Site } from '../context.ts'
import type { Rank } from './ranks.ts'

const p = new THREE.Vector3(), pivot = new THREE.Vector3()
const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ')
const upright = new THREE.Quaternion(), space = new RAPIER.Capsule(.4, .26)
const ease = THREE.MathUtils.smoothstep

/** The crowd model pivots at the chest and has much shorter legs than
 * the driver. Plant the shoes on the kerb through the crouch and step
 * back, then lift each one separately as it crosses the sill. */
function footing(fig: Figure, floor: number, t: number): void {
  const { limbs: l, look: k } = fig
  fig.plant = 1 - ease(t, .51, .746)
  if (!fig.plant) return
  q.setFromEuler(e.set(l.lean, l.spin, l.roll)).premultiply(fig.q)
  const up = p.set(0, 1, 0).applyQuaternion(q.invert())
  const x = up.x * k.wide, y = up.y * k.tall, z = up.z * k.wide
  const scale = Math.hypot(y, z), tilt = Math.atan2(z, y)
  const hip = fig.p.y + .85 * (k.tall - 1) - .39 * y
  const back = .242 * ease(t, .163, .32)
  for (const left of [false, true]) {
    const step = left ? ease(t, .214, .335) : ease(t, .13, .24)
    const enter = left ? ease(t, .526, .746) : ease(t, .323, .56)
    const lift = .08 * Math.sin(Math.PI * step) + .12 * Math.sin(Math.PI * enter)
    const high = (floor + .06 * scale + lift - hip - (left ? .11 : -.11) * x) / scale
    const ahead = (back - .235 * step) / k.wide + .39 * Math.sin(l.lean)
    const knee = Math.acos(clamp((ahead ** 2 + high ** 2 - .21 ** 2 - .19 ** 2) / (.42 * .19), -.85, .999))
    const angle = Math.atan2(ahead, -high) + Math.atan2(.19 * Math.sin(knee), .21 + .19 * Math.cos(knee)) - tilt
    const thigh = left ? 'legL' : 'legR', shin = left ? 'kneeL' : 'kneeR'
    l[thigh] = lerp(angle, l[thigh], enter)
    l[shin] = lerp(knee, l[shin], enter)
  }
}

/** The crowd shader bends the elbow first, pitches the arm, then swings
 * the whole arm out sideways. Solve those hinges from the moving handle. */
function grasp(fig: Figure, path: Boarding, t: number): void {
  const { limbs: l, look: k } = fig
  const weight = path.reach.weight
  if (!weight) return
  q.setFromEuler(e.set(l.lean, l.spin + l.waist, l.roll)).premultiply(fig.q)
  pivot.set(0, .85 * (k.tall - 1), 0).applyQuaternion(fig.q)
  p.copy(path.reach.at).sub(fig.p).sub(pivot).applyQuaternion(q.invert())
  let x = p.x / k.wide - .215, y = p.y / k.tall - .2, z = p.z / k.wide
  const side = .057 + k.belly * .045
  // A passenger has shorter arms than the driver. Scoot to the edge
  // of the cushion for the inside pull, then slide back with the door.
  const distance = Math.hypot(x, y, z)
  const shift = clamp(distance - Math.hypot(.487, side), 0, .18) * ease(t, .535, .644) * (1 - ease(t, .97, 1.017))
  if (shift) {
    const amount = shift / distance
    fig.p.addScaledVector(p.set(x * k.wide, y * k.tall, z * k.wide).applyQuaternion(q.invert()), amount)
    x *= 1 - amount
    y *= 1 - amount
    z *= 1 - amount
  }
  const down = Math.sqrt(Math.max(0, x * x + y * y - side * side))
  const out = wrap(Math.atan2(x, -y) - Math.atan2(side, down))
  const length = clamp(Math.hypot(down, z), .093, .4899)
  const elbow = Math.acos(clamp((length ** 2 - .24 ** 2 - .25 ** 2) / (.48 * .25), -1, 1))
  const arm = Math.atan2(z, down) - Math.atan2(.25 * Math.sin(elbow), .24 + .25 * Math.cos(elbow))
  l.armL = lerp(l.armL, arm, weight)
  l.outL = lerp(l.outL, clamp(out, -1.37, 1.76), weight)
  l.elbowL = lerp(l.elbowL, elbow, weight)
}

/** A passenger uses the same hinge, catch, path and sound as the driver.
 * The pedestrian capsule steps aside while the body passes the sill. */
export class TaxiDoor {
  readonly path: Boarding
  readonly car: Thing
  readonly actor: Actor
  readonly rank: Rank
  readonly leaving: boolean
  readonly handle: THREE.Vector3
  readonly centre = new THREE.Vector3()
  readonly heading: number
  private readonly look: Look
  private readonly size: number
  progress: number

  constructor(car: Thing, actor: Actor, rank: Rank, leaving: boolean, landing?: THREE.Vector3) {
    this.car = car
    this.actor = actor
    this.rank = rank
    this.leaving = leaving
    const cabin = car.spec.cabin!
    this.look = { ...actor.who.look }
    this.size = cabin.size
    const door = car.spec.axles!.doors.find(d => d.side === 1)!
    const path = this.path = new Boarding(door, cabin.seats[1]!.at, 0, false, leaving)
    this.progress = leaving ? path.end : path.begin
    this.centre.copy(car.body.translation())
    this.heading = e.setFromQuaternion(q.copy(car.body.rotation())).y - Math.PI / 2
    this.handle = path.start.clone().applyQuaternion(q).add(this.centre)
    this.handle.y = FEET + (landing?.y ?? rank.ground(this.handle.z))
    path.start.y = this.handle.y - FEET - this.centre.y
  }

  /** Also test the walk to the latch. A bollard can miss the entire
   * sweep of the panel but still stand between the customer and car. */
  clear(s: Site, aside?: THREE.Vector3): boolean {
    const { actor, car, path, rank, handle } = this
    if (!clears(s.physics, car, path, actor.thing)) return false
    const end = aside ?? (this.leaving ? rank.exit : actor.at)
    const n = Math.ceil(end.distanceTo(handle) / .21)
    for (let i = 0; i <= n; i++) {
      p.lerpVectors(handle, end, i / Math.max(1, n))
      if (!aside) p.y = FEET + rank.ground(p.z)
      if (s.physics.world.intersectionWithShape(p, upright, space, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined, undefined, actor.thing.body)) return false
    }
    return true
  }

  begin(s: Site): void {
    if (this.leaving) s.cabins.passenger(this.car, null)
    this.actor.leave()
    const fig = this.actor.fig
    fig.shown = true
    fig.look = this.look
    fig.plant = 0
  }

  step(s: Site, h: number): boolean {
    this.progress = swingDoor(s.sound, this.car, this.path, this.progress, this.leaving, h)
    return this.progress === (this.leaving ? this.path.begin : this.path.end)
  }

  draw(): void {
    const { car, path, actor, progress: t, look } = this
    const body = car.spec.object!, fig = actor.fig, l = fig.limbs
    q.copy(body.quaternion).multiply(car.spec.axles!.chassis.quaternion)
    const pose = path.sample(t, body.position, q, 0)
    const sit = ease(t, .363, .7), settle = ease(t, .71, 1.01)
    look.tall = lerp(actor.who.look.tall, this.size, sit)
    look.wide = lerp(actor.who.look.wide, this.size * actor.who.look.wide, sit)
    fig.q.copy(path.facing)
    // The simplified figure pivots at the waist. Match both the
    // planted feet on the pavement and the seat used by Cabins.draw.
    fig.p.set(0, lerp(FEET - .916, SEAT_DROP + .85 * (1 - this.size), sit), 0)
      .applyQuaternion(fig.q).add(path.pelvis)
    fig.p.y += .123 * ease(t, .02, .113) * (1 - ease(t, .254, .387))
    fig.shade = lerp(1, .92, sit)
    l.up = l.waist = 0
    l.lean = lerp(pose.waist[0], -.1, settle)
    l.roll = pose.waist[2] * (1 - settle)
    l.spin = pose.waist[1] * (1 - settle)
    l.turn = pose.neck[1] * (1 - settle)
    l.nod = lerp(pose.neck[0], .05, settle)
    l.armR = lerp(-(pose.right?.arm ?? pose.arm)[0], .5, sit)
    l.elbowR = lerp(-(pose.right?.elbow ?? pose.elbow), .9, sit)
    l.outR = lerp(.14, .06, sit)
    l.armL = lerp(0, .5, sit)
    l.elbowL = lerp(.2, .9, sit)
    l.outL = .12
    l.legL = lerp(clamp(-pose.thigh[0], -.57, 1.9), 1.72, settle)
    l.legR = lerp(clamp(-(pose.right?.thigh ?? pose.thigh)[0], -.57, 1.9), 1.72, settle)
    l.kneeL = lerp(pose.knee, .91, settle)
    l.kneeR = lerp(pose.right?.knee ?? pose.knee, .91, settle)
    grasp(fig, path, t)
    footing(fig, this.handle.y - FEET, t)
  }

  finish(s: Site): void {
    this.path.door.pose(0)
    const a = this.actor
    a.fig.shown = false
    if (this.leaving) a.cast(a.who, this.handle, this.heading, a.thing.name)
    else s.cabins.passenger(this.car, a.who)
  }
}
