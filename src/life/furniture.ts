import type { Thing } from '../physics/thing.ts'
import { ITEMS } from '../world/rooms/items.ts'
import type { Suite } from '../world/shell.ts'
import type { Act } from './acts.ts'
import type { Prop } from './body.ts'
import type { Floor, Spot } from './floor.ts'
import { JOBS } from './jobs.ts'

/** Somewhere they go, and what they do when they get there. */
export interface Stop extends Spot {
  act: Act
  /** Keep a working position even if a visitor changes the pose. */
  job?: boolean
  /** Seconds, at least and at most. */
  secs: readonly [number, number]
  prop: Prop
  /** Where the furniture wants them, if that is not where they would stand. */
  on: { x: number; z: number; lift: number; lie: boolean; seat?: boolean; support: Thing } | null
  window: boolean
}

/** A bed or chair supplies its own spot. Work done standing up also
 * needs a patch of clear floor, facing the item from wherever it fits. */
export function placeAt(floor: Floor, s: Suite, g: Suite['goods'][number], secs: readonly [number, number]): Stop | null {
  const job = JOBS[g.put.key], { put } = g, [hx, , hz] = ITEMS[put.key].half
  if (!job) throw new Error(`Nobody knows what to do with a ${put.key}`)
  const sin = Math.sin(put.turn), cos = Math.cos(put.turn), out = hz + 0.36, way = job.where === 'behind' ? -1 : 1
  // furniture is measured back from the wall, but faces the other way
  const stand = floor.keep({ x: put.x + sin * out * way, z: put.z - cos * out * way }), face = s.yaw + put.turn
  const base = { x: stand?.x ?? put.x, z: stand?.z ?? put.z, act: job.act, secs, prop: job.prop ?? 'none' as const, window: false }
  if (job.where !== 'on') {
    if (!stand) return null
    const dx = put.x - stand.x, dz = stand.z - put.z
    const side = Math.abs(dx * cos - dz * sin) - hx, end = Math.abs(dx * sin + dz * cos) - hz
    if (Math.hypot(Math.max(0, side), Math.max(0, end)) > 1.1) return null
    return { ...base, yaw: s.yaw + Math.atan2(dx, dz), on: null, job: true }
  }
  if (job.seat) {
    const [height, front] = job.seat, along = front - 0.197
    return { ...base, yaw: face, on: { support: g.thing, x: put.x + sin * along, z: put.z - cos * along,
      lift: put.lift + height - 0.36, lie: false, seat: true } }
  }
  if (job.lie) {
    // The head rests just short of the headboard. Allow for the depth
    // of a sleeping person's shoulders on top of each mattress.
    const back = Math.max(0, hz - 0.98)
    return { ...base, yaw: face, on: { support: g.thing, x: put.x - sin * back, z: put.z + cos * back,
      lift: put.lift + (job.lift ?? 0) - 0.67, lie: true } }
  }
  const across = job.side ? hx - 0.4 : 0
  return { ...base, yaw: job.side ? face + Math.PI / 2 : face, on: { support: g.thing, x: put.x - cos * across, z: put.z - sin * across, lift: job.lift ?? 0, lie: false } }
}
