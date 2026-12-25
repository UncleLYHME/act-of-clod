import { makeRng, type Rng } from '../../core/math.ts'
import { ITEMS, type ItemKey } from './items.ts'

/** In metres: across from the middle of the room, back from its front wall. */
export interface Put { key: ItemKey; x: number; z: number; turn: number; lift: number }
interface Space { w: number; deep: number; /** Which end the inner door is at. */ door: 'front' | 'back'; /** Somebody has to get through to the room behind. */ aisle?: boolean }
interface Box { x: number; z: number; w: number; d: number }

const hits = (a: Box, b: Box, gap: number): boolean => Math.abs(a.x - b.x) < a.w + b.w + gap && Math.abs(a.z - b.z) < a.d + b.d + gap

/** Furnish a room. Whatever will not fit is left out, except for the first `must`: those are what the room is about. */
export function arrange(keys: readonly ItemKey[], room: Space, r: Rng, must = 1): Put[] {
  // moving everything about a bit usually does it. With dice of its own, so that next door stays as it was
  const spare = makeRng(keys.length)
  for (let i = 0; i < 40; i++) {
    const put = place(keys, room, i ? spare : r)
    if (keys.slice(0, must).every((k) => put.some((p) => p.key === k))) return put
  }
  throw new Error(`No room for ${keys.slice(0, must).join(' and ')}`)
}
/** The first thing in pride of place, the rest against the walls, facing the window or each other. */
function place(keys: readonly ItemKey[], room: Space, r: Rng): Put[] {
  const out: Put[] = [], taken: Box[] = [], { w, deep } = room, away = room.door === 'front' ? Math.PI : 0, lo = 0.62, hi = deep - 0.3
  // nobody can open a door with a fridge behind it
  const doorway: Box = { x: 0, z: room.door === 'front' ? 0.35 : deep - 0.35, w: 0.5, d: 0.35 }
  if (room.aisle) taken.push({ x: 0, z: deep / 2, w: 0.62, d: deep / 2 })
  const fits = (key: ItemKey, x: number, z: number, turn: number, star: boolean): boolean => {
    const [hx, , hz] = ITEMS[key].half, c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)), half = { w: c * hx + s * hz, d: s * hx + c * hz }, side = w / 2 - 0.16 - half.w
    if (side < 0 || hi - half.d < lo + half.d) return false
    // slots are asked for in shares of the space that is left
    const at: Box = { x: x * side, z: lo + half.d + z * (hi - lo - half.d * 2), ...half }
    if (taken.some((t) => hits(at, t, 0.08)) || hits(at, doorway, star ? 0.1 : 0)) return false
    taken.push(at)
    out.push({ key, x: at.x, z: at.z, turn, lift: 0 })
    return true
  }
  const flip = r.chance(0.5) ? -1 : 1, near = room.door === 'front' ? 1 : 0
  keys.forEach((key, i) => {
    const jitter = r.range(-0.22, 0.22)
    const round: [number, number, number][] = [[-flip, 1 - near, away], [flip, 1 - near, away], [-flip, r.range(0.35, 0.65), (flip * Math.PI) / 2], [flip, r.range(0.35, 0.65), (flip * Math.PI) / -2], [-flip, near, away], [flip, near, away], [-flip, 0.75, away], [flip, 0.25, away]]
    const spots: [number, number, number][] = i === 0 && !room.aisle
      ? [[flip * r.range(0, 0.5), r.range(0.4, 0.62), away + jitter], [flip * -0.6, 0.5, away], [0, 0.5, away], [0, 0.5, away + Math.PI / 2]]
      : round
    for (const [x, z, turn] of spots) if (fits(key, x, z, turn, i === 0 && !room.aisle)) return
    if (i === 0 && !room.aisle) throw new Error(`${ITEMS[key].name} does not fit through the door`)
  })
  return out
}
