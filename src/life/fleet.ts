import type { Thing } from '../physics/thing.ts'

/** Half width and half length of something with wheels. */
export interface Vehicle {
  thing: Thing
  wide: number
  long: number
  /** Where it is about to be, for whoever moves before the physics does. */
  spot?: { x: number; z: number; yaw: number }
}
export interface Box { x: number; z: number; yaw: number; wide: number; long: number }

const yawOf = (t: Thing): number => { const q = t.body.rotation(); return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.x * q.x + q.y * q.y)) }
export function spotOf(v: Vehicle): { x: number; z: number; yaw: number } {
  if (v.spot && !v.thing.spec.axles?.parked) return v.spot
  const p = v.thing.body.translation()
  return { x: p.x, z: p.z, yaw: yawOf(v.thing) }
}
/** Whether two rectangles on the road overlap. */
export function overlap(a: Box, b: Box): boolean {
  const dx = b.x - a.x, dz = b.z - a.z
  for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
    const s = Math.sin(yaw), c = Math.cos(yaw), reach = (o: Box): number => Math.abs(Math.cos(o.yaw - yaw)) * o.long + Math.abs(Math.sin(o.yaw - yaw)) * o.wide
    if (Math.abs(dx * s + dz * c) > reach(a) + reach(b)) return false
  }
  return true
}

/** Everything on wheels, so that none of it is ever in the same place as the rest. */
export class Fleet {
  private readonly all: Vehicle[] = []

  join(v: Vehicle): void {
    this.all.push(v)
  }
  /** Whoever is already where `me` would like to be, `pad` metres included. Wrecks do not count: they can be pushed. */
  clash(me: Vehicle, x: number, z: number, yaw: number, pad = 0.12, use: 'drive' | 'spawn' = 'drive'): Vehicle | null {
    const mine: Box = { x, z, yaw, wide: me.wide + pad, long: me.long + pad }
    for (const v of this.all) {
      if (v.thing === me.thing || v.thing.state !== 'home') continue
      // A driver can nudge an abandoned car along the road, but cannot
      // appear on top of it or push it while either person is boarding.
      const a = v.thing.spec.axles
      if (use === 'drive' && a?.parked && !a.occupied && !a.boarding && !a.riding) continue
      const p = spotOf(v)
      if (Math.abs(p.x - x) > 12 || Math.abs(p.z - z) > 12) continue
      if (overlap(mine, { x: p.x, z: p.z, yaw: p.yaw, wide: v.wide, long: v.long })) return v
    }
    return null
  }
  /** Whatever is on top of a patch of road. */
  touching(b: Box): Vehicle | null {
    for (const v of this.all) if (v.thing.state === 'home') {
      const p = v.thing.body.translation()
      if (Math.hypot(p.x - b.x, p.z - b.z) < 9 && overlap(b, { x: p.x, z: p.z, yaw: yawOf(v.thing), wide: v.wide, long: v.long })) return v
    }
    return null
  }
  clashes(me: Vehicle, x: number, z: number, yaw: number): boolean {
    return this.clash(me, x, z, yaw) !== null
  }
  /** Pairs of vehicles inside each other. There should not be any. */
  tangles(): [string, string][] {
    const out: [string, string][] = []
    this.all.forEach((a, i) => {
      if (a.thing.state !== 'home') return
      const p = a.thing.body.translation(), box: Box = { x: p.x, z: p.z, yaw: yawOf(a.thing), wide: a.wide, long: a.long }
      for (const b of this.all.slice(i + 1)) if (b.thing.state === 'home') {
        const q = b.thing.body.translation()
        if (overlap(box, { x: q.x, z: q.z, yaw: yawOf(b.thing), wide: b.wide, long: b.long })) out.push([a.thing.name, b.thing.name])
      }
    })
    return out
  }
}
