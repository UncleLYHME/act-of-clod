import { clamp, lerp } from '../core/math.ts'
import { footing } from '../world/ground.ts'
import type { Act } from './acts.ts'
import type { Figure, Look } from './crowd.ts'
import type { Gait } from './looks.ts'

const { PI, sin, cos, atan2, sqrt, hypot, min } = Math
const THIGH = .21, SHIN = .19, HIP = .39, TAU = 2 * PI

export const running = (act: Act): number => act === 'walk' || act === 'carry' || act === 'sneak' ? 0 : 1

/** A cycle is two steps. Keep the distance within reach even for a
 * tall, narrow figure whose legs swing across a smaller forward span. */
export function strideLength(act: Act, gait: Gait, look: Look, run = running(act)): number {
  const { wide, tall } = look, arc = act === 'sneak' ? .58 : gait.stride
  return lerp(min(.82 * wide, 1.55 * sin(arc) * tall), min(1.34 * wide, 1.49 * tall), run)
}

class Foot {
  forward = 0
  high = 0
  ground = 0
  progress = 0

  /** Travel back at precisely street speed, then swing forward with
   * matching speed at either end. Runners have a brief flight phase. */
  step(phase: number, length: number, run: number, lift: number): void {
    const stance = lerp(.504, .257, run)
    // The glazier at the front of a pane walks backwards.
    const start = phase + stance * .5, u = start - Math.floor(start)
    const swing = Math.max(0, (u - stance) / (1 - stance))
    this.progress = swing * swing * (3 - 2 * swing)
    this.forward = length * (stance * .5 - u + this.progress)
    this.high = lift * sin(PI * swing) * (1 + run * .12 * cos(PI * swing))
    this.ground = 0
  }
}

const left = new Foot(), right = new Foot()

/** A local floor or doorstep takes precedence over the street. */
export type Floor = (x: number, z: number) => number | undefined
function under(x: number, z: number, floor?: Floor): number {
  return floor?.(x, z) ?? footing(x, z)
}

/** Solve only the street-plane coordinates. The figure's matrix has
 * already set the lean, twist and width. Lay both soles on their paths,
 * lower the hips just enough for the straighter leg, then bend the knees.
 * No extra pose buffers or per-person allocations. */
export function plantFeet(fig: Figure, act: Act, gait: Gait, t: number, run = running(act), pace = 1, streetYaw?: number, floor?: Floor): void {
  const { limbs: l, look, plant } = fig, { wide, tall } = look
  const length = strideLength(act, gait, look, run) * pace
  const lift = tall * lerp(.079 + gait.bounce * .39, .204, run) * pace
  left.step(t / TAU + .5, length, run, lift)
  right.step(t / TAU, length, run, lift)

  // Y and Z rows of the YXZ rotation and scale used by Crowd.draw.
  const a = sin(l.lean), b = cos(l.lean), c = sin(l.spin), d = cos(l.spin), e = sin(l.roll), f = cos(l.roll)
  if (streetYaw !== undefined) {
    const sx = sin(streetYaw), sz = cos(streetYaw)
    for (let i = 0; i < 2; i++) {
      const foot = i ? right : left
      const z = foot.forward + .055 * wide, x = (i ? -.11 : .11) * wide + e * .74 * tall + c * z
      // Start rising from the previous footprint, well before the toe
      // reaches the kerb. The same arc works when descending backwards.
      const from = z - foot.progress * length
      const px = fig.p.x + sz * x + sx * from, pz = fig.p.z - sx * x + sz * from
      const start = under(px, pz, floor)
      const end = foot.progress ? under(px + sx * length, pz + sz * length, floor) : start
      foot.ground = lerp(start, end, foot.progress) + .86 - fig.p.y
      foot.high += foot.ground
    }
  }
  const yx = b * e * wide, yy = b * f * tall, yz = -a * wide
  const zx = (d * a * e - c * f) * wide, zy = (d * a * f + c * e) * tall, zz = b * d * wide
  if (act === 'haul') {
    // The shoulder rocks about the origin. Cancel the hip's travel so
    // the crew can lean on the rope without skating along the path.
    left.forward = .126 * wide + HIP * zy
    right.forward = -.113 * wide + HIP * zy
  }
  const span = hypot(zy, zz), across = zy / span, down = zz / span
  const rise = yy * down - yz * across, slope = yy * across + yz * down
  const ankle = .06 * hypot(yy, yz) - .85 * tall + HIP * yy
  const reach = THIGH + SHIN - .001
  // Walkers rise over the planted leg. Runners absorb the landing with
  // a bent knee and reach the high point between the two contacts.
  const arc = sin(t) ** 2
  const lengthRatio = length / wide
  const walk = (act === 'sneak' ? -.076 : -.026 + gait.bounce * .08) - .081 * lengthRatio * lengthRatio * arc
  let up = tall * lerp(-.006, lerp(walk, -.084 + .089 * arc, run), pace) + (left.ground + right.ground) * .5
  if (act === 'haul') up = l.up
  for (let i = 0; i < 2; i++) {
    const foot = i ? right : left, x = i ? -.11 : .11
    foot.forward = (foot.forward - x * zx) / span
    foot.high += ankle - x * yx - slope * foot.forward
    const limit = foot.high + rise * sqrt(Math.max(0, reach * reach - foot.forward * foot.forward))
    const blend = Math.max(0, .04 - Math.abs(limit - up))
    up = min(up, limit) - blend * blend / .16
  }
  l.up += (up - l.up) * plant
  for (let i = 0; i < 2; i++) {
    const foot = i ? right : left, y = (foot.high - up) / rise, z = foot.forward
    const knee = Math.acos(clamp((y * y + z * z - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN), -.996, 1))
    const leg = atan2(z * down - y * across, -y * down - z * across) + atan2(SHIN * sin(knee), THIGH + SHIN * cos(knee))
    if (i) {
      l.legR += (leg - l.legR) * plant
      l.kneeR += (knee - l.kneeR) * plant
    } else {
      l.legL += (leg - l.legL) * plant
      l.kneeL += (knee - l.kneeL) * plant
    }
  }
}
