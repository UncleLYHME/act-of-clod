import type { Treads } from '../physics/thing.ts'
import { clamp, lerp } from '../core/math.ts'

/** The two treads a shoe travels between. Keep the landing while
 * rounding a bend or easing off the throttle near a step edge. */
interface Landing { from: number; to: number; swinging: boolean }
export class Landings {
  readonly treads: Treads
  readonly feet: [Landing?, Landing?] = []
  limit = 0
  constructor(treads: Treads) { this.treads = treads }
}

export interface Grade {
  /** Centre of the plane in the frame of the pelvis. */
  y: number
  plane: number
  weight: number
  along: number
  across: number
  /** The actual ramp ends in this coordinate system. */
  bottom: number
  top: number
  rim?: number
  cord?: readonly { x: number; y: number; z: number }[]
  treads?: Treads
  landings?: Landings
  /** Shorter strides as the grade steepens. */
  stride: number
}

export interface Foot { forward: number; lift: number; pitch: number; swing?: number; out?: number; flat?: number }

/** A little flexion on slopes gives the leg room to reach down as
 * well as forward. Standing still on a hillside needs much less. */
export function bend(g: Grade, moving: number) {
  const lean = Math.abs(g.along), across = Math.abs(g.across)
  return g.weight * Math.min(.15, .106 * across + .217 * lean * moving + (g.treads ? .012 : 0))
}

function tread(g: Grade, t: Treads, y: number, climb: number, previous?: number) {
  const over = y + g.along * (.05 + Math.sign(g.along) * .038)
  const index = (over - g.bottom) / t.up
  let i = Math.floor(index)
  if (previous !== undefined && g.landings) {
    // Don't jump to the next riser on a millimetre of drift.
    const held = Math.round(previous), limit = g.landings.limit
    if (Math.abs(index - held - .5) < .673 && Math.abs(climb) > .23) i = held
    i = clamp(i, previous - limit, previous + limit)
  }
  if (i < 0 || i >= t.count) return { i, y: clamp(over, g.bottom, g.top), offset: 0 }
  const step = g.bottom + (i + .5) * t.up
  // Centre the ball of the foot before it bears weight. The heel
  // can overhang the nosing on a narrow step.
  const offset = Math.abs(climb) > .23 ? clamp((step - over) / climb, -.193, .17) : 0
  return { i, y: step + t.lip, offset }
}

export function plant(g: Grade, foot: Foot, side: number, across: number, forward: number, stride: number, support: number) {
  const t = g.treads
  const travel = foot.forward
  const along = g.along * forward
  const level = (z: number) => g.plane + along * z + g.across *
    (side * (.12 + .14 * Math.abs(across)) + clamp(z, -.144, .144) * across)
  if (g.cord) {
    const x = side * (.12 + .14 * Math.abs(across)) + clamp(travel, -.144, .144) * across
    // Give the heel and toe time to clear the cable, independently
    // of the centre of the capsule and the phase of the other shoe.
    const z = travel * forward - .071 * Math.sin(foot.pitch)
    let lift = foot.lift
    for (let i = 1; i < g.cord.length; i++) {
      const p = g.cord[i - 1]!, q = g.cord[i]!
      const a = q.x - p.x, b = q.z - p.z
      const t = clamp(((x - p.x) * a + (z + .05 - p.z) * b) / Math.max(.0001, a * a + b * b))
      const dx = Math.max(0, Math.abs(p.x + t * a - x) - .076)
      const dz = Math.max(0, Math.abs(p.z + t * b - z - .05) - .179)
      const u = clamp(1 - Math.hypot(dx / .046, dz / .134))
      const level = lerp(p.y, q.y, t) - g.y + .005 + Math.sin(foot.pitch) * clamp(p.z + t * b - z, -.107, .207)
      lift = Math.max(lift, lerp(foot.lift, level, u * u * (3 - 2 * u)))
    }
    foot.lift = lift
  } else if (g.rim) {
    // Fit the whole sole over a rounded lip, including the high
    // point between heel and toe as the foot clears the corner.
    const radius = g.rim
    const x = side * (.12 + .14 * Math.abs(across)) + clamp(travel, -.144, .144) * across
    const dx = Math.max(0, Math.abs(radius * g.across - x) - .076)
    const dz = radius * g.along - travel * forward
    const at = (z: number) => clamp(g.plane + radius - Math.hypot(dx, dz - z), g.bottom, g.top)
    const pitch = (foot.pitch - Math.atan((at(.207) - at(-.107)) / .314)) * g.weight
    const c = Math.cos(pitch), s = Math.sin(pitch)
    let level = g.bottom
    for (let i = 0; i <= 8; ++i) {
      const z = -.107 + .314 * i / 8
      level = Math.max(level, at(z * c - .071 * s) + z * s - .071 * (1 - c))
    }
    foot.lift += g.weight * level
    foot.pitch = pitch + (1 - g.weight) * foot.pitch
  } else if (t) {
    // Predict both ends of the stride. As the body moves on, the
    // two landing points stay put. Only the foot moves between them.
    const u = stride < .06 ? undefined : foot.swing
    const takeoff = u === undefined ? travel : -stride * (support + u * (1 - 2 * support))
    const kFoot = side > 0 ? 0 : 1, marks = g.landings
    const held = marks?.feet[kFoot]
    // Finish on the chosen step even if the last adjustment was
    // only partway through when the swing ended.
    const last = held && u === undefined ? (held.swinging ? Math.round(held.to) : held.to) : held?.from
    const from = tread(g, t, level(takeoff), along, last)
    const to = u === undefined ? from : tread(g, t, level(takeoff + stride), along, held?.swinging ? held.to : undefined)
    if (marks) marks.feet[kFoot] = { from: from.i, to: to.i, swinging: u !== undefined }
    const arc = Math.sin(Math.PI * (u ?? 0))
    // On the way up the toe has to clear the riser first. On the
    // way down the heel must pass it before the shoe drops.
    const a = (u ?? 0) + .163 * Math.sign(to.y - from.y) * arc
    const k = a * a * (3 - 2 * a)
    foot.forward += g.weight * lerp(from.offset, to.offset, u ?? 0)
    foot.lift += g.weight * (lerp(from.y, to.y, k) - g.y + .066 * arc * clamp(stride))
    foot.pitch *= 1 - .65 * g.weight
  } else {
    // Raise the ankle by the sole thickness measured normal to the
    // ramp. Let the heel and toe level off separately over the crest.
    const y = level(travel)
    const toe = clamp(y + g.along * .207, g.bottom, g.top)
    const heel = clamp(y - g.along * .107, g.bottom, g.top)
    const slope = (toe - heel) / .314
    foot.pitch -= Math.atan(slope) * g.weight
    foot.lift += g.weight * (heel + slope * .107 - g.y + .071 * (Math.hypot(1, slope) - 1) + Math.abs(g.across) * .061)
  }
}
