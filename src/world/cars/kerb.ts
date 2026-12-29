import { ORDINARY, RAPIER, ROLLOVER, type Physics } from '../../physics/physics.ts'
import type { Thing } from '../../physics/thing.ts'

// Solver groups leave queries (including feet and camera) alone. Only
// the dropped chassis and the sharp face of the slab ignore one another.
export const PAVEMENT_SOLVER = (1 << 16) | 1
const SKID = (2 << 16) | 2, ALL = 0xffffffff

export function uprightOnStreet(car: Thing): boolean {
  const q = car.body.rotation()
  return q.x * q.x + q.z * q.z <= .022 && car.body.translation().y <= 1.26
}

/** Losing a wheel can drop the nose below the lip before the hub gets
 * there. Slide the underside along the same slope as the tyres. */
export function skidPlate(car: Thing, lowered: boolean): void {
  for (const [i, shape] of car.spec.shapes.entries()) {
    if (shape.kind !== 'box' || (shape.at?.[1] ?? 0) >= shape.half[1]) continue
    const panel = car.colliders[i]!
    panel.setCollisionGroups(lowered ? ALL : ORDINARY)
    panel.setSolverGroups(lowered ? SKID : ALL)
  }
}

/** The hard edge stays where it is. Spread the tyre's climb over the
 * last tyre radius, including the corners, so it rolls up before meeting it. */
export function bevel(physics: Physics, x: number, z: number, width: number, depth: number, height: number, apron: number): void {
  // One surface under the whole block. Short strips along its edges
  // have an uphill face on the way out, even when hidden in the kerb.
  const points: number[] = []
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const entry = b > 0 && apron > 0
    points.push(a * (width / 2 + .32), entry ? -.006 : -.018, b * (depth / 2 + (entry ? apron + .1 : .32)))
    points.push(a * (width / 2 + .02), height - .006, b * (depth / 2 + (entry ? .16 : .02)))
  }
  const edge = RAPIER.ColliderDesc.convexHull(new Float32Array(points))!
  physics.world.createCollider(edge.setTranslation(x, 0, z).setCollisionGroups(ROLLOVER)
    .setFriction(.05).setRestitution(0).setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min))
}

/** Let each axle lift the body in turn, then absorb the rebound.
 * A stunt ramp, an airborne car or a crash gets no assistance. */
export function settleKerb(physics: Physics, car: Thing, h: number, left: number): number {
  const { body, colliders, spec: { axles } } = car
  if (!axles?.parked || axles.wear.recoil > 0 || !uprightOnStreet(car)) return 0
  const v = body.linvel()
  if (v.y < -6.2) return 0
  let touch = false
  // Rapier also reports nearby pairs whose shapes have separated.
  // Only damp a tyre or sagging chassis contact and its immediate rebound.
  const { world } = physics
  for (let i = axles.wear.missing ? 0 : colliders.length - 4; i < colliders.length && !touch; i++) {
    const part = colliders[i]!
    world.contactPairsWith(part, c => {
      if (c.collisionGroups() === ROLLOVER) world.contactPair(part, c, m => {
        if (m.numSolverContacts() && Math.abs(m.normal().y) < .999) touch = true
      })
    })
  }
  left = touch ? .12 : left - h
  if (left <= 0) return 0
  if (v.y > 0) body.setLinvel({ x: v.x, y: Math.min(1.05, v.y * Math.exp(-24 * h)), z: v.z }, true)
  const spin = body.angvel(), k = Math.min(Math.exp(-25 * h), 1.9 / Math.hypot(spin.x, spin.z))
  body.setAngvel({ x: spin.x * k, y: spin.y, z: spin.z * k }, true)
  return left
}
