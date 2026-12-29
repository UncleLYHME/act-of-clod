import { makeRng, type Rng } from '../../core/math.ts'
import { ITEMS, SOFTS, type ItemKey } from './items.ts'

/** In metres: across from the middle of the room, back from its front wall. */
export interface Put { key: ItemKey; x: number; z: number; turn: number; lift: number }
interface Space {
  w: number
  deep: number
  door: 'front' | 'back'
  /** Window displays face the pavement. Furniture upstairs faces its visitors. */
  shop?: boolean
  /** Half the width to leave free between the doors, and the centre of the passage. */
  aisle?: number
  centre?: number
  /** Where the two arches of a side gallery open into the room. */
  gallery?: { side: number; start: number }
}
interface Box { x: number; z: number; w: number; d: number }

const hits = (a: Box, b: Box, gap: number): boolean => Math.abs(a.x - b.x) < a.w + b.w + gap && Math.abs(a.z - b.z) < a.d + b.d + gap

/** Leave room for the swept quarter circle and the person pulling it.
 * Rear rooms have the hinges on the opposite side in room coordinates. */
export function inSwing(room: Space, box: Box, pull = false): boolean {
  const rear = room.door === 'front'
  const toward = (box.x - (room.centre ?? 0)) * (rear ? -1 : 1)
  const into = (half: number, depth: number): boolean => {
    const edge = depth - box.d
    if (toward + half + box.w > -.15 &&
      Math.hypot(Math.max(0, toward + half - box.w), Math.max(0, edge)) < half * 2 + .15) return true
    // Prefer to leave both standing positions in Doors.pullToOpen
    // clear. In a tight storeroom one side may have to push instead.
    if (room.aisle) {
      if (!pull) return false
      const occupied = (x: number, z: number) =>
        Math.hypot(Math.max(0, Math.abs(toward - x) - box.w), Math.max(0, Math.abs(depth - z) - box.d)) < .4
      return occupied(half + .2, half + .42) || occupied(.442 - half, half * 2 + .24)
    }
    // Step back beside the latch, come round the end of the open door,
    // then step away with the handle as it closes.
    const blocks = (x: number, z: number) =>
      Math.hypot(Math.max(0, Math.abs(toward - x) - box.w), Math.max(0, edge - z)) < .35
    return blocks(.8, 1.02) || blocks(-.16, 1.44) || blocks(.16, 1.65)
  }
  if (!room.aisle) return into(.6, rear ? box.z : room.deep - box.z)
  // The shop has an arch to the hall, the room behind has two doors.
  return rear && into(.785, box.z) || into(.91, (rear ? room.deep - box.z : box.z) - .15)
}

/** Furnish a room. Whatever will not fit is left out, except for the first `must`: those are what the room is about. */
export function arrange(keys: readonly ItemKey[], room: Space, r: Rng, must = 1): Put[] {
  // moving everything about a bit usually does it. With dice of its own, so that next door stays as it was
  const spare = makeRng(keys.length)
  if (room.aisle) {
    const widest = Math.max(...keys.slice(0, must).map((key) => {
      const [x, , z] = ITEMS[key].half
      return 2 * Math.min(x, z)
    }))
    // A few of the older houses only have room for a single-file passage.
    room = { ...room, aisle: Math.max(0.36, Math.min(room.aisle, room.w / 2 + Math.abs(room.centre ?? 0) - 0.241 - widest)) }
  }
  for (let i = 0; i < 40; i++) {
    const put = place(keys, room, i ? spare : r, i > 15)
    if (keys.slice(0, must).every((k) => put.some((p) => p.key === k))) return put
  }
  throw new Error(`No room for ${keys.slice(0, must).join(' and ')} in ${JSON.stringify(room)}`)
}
/** The first thing in pride of place, the rest against the walls, facing the door or each other. */
function place(keys: readonly ItemKey[], room: Space, r: Rng, compact: boolean): Put[] {
  const out: Put[] = [], taken: Box[] = [], { w, deep } = room, away = room.door === 'front' ? Math.PI : 0
  const lo = .62, hi = deep - (compact && room.door === 'front' ? .23 : .3)
  // nobody can open a door with a fridge behind it
  const centre = room.centre ?? 0
  const doorway: Box = { x: centre, z: room.door === 'front' ? 0.67 : deep - 0.67, w: 0.66, d: 0.67 }
  if (room.aisle) taken.push({ x: centre, z: deep / 2, w: room.aisle, d: deep / 2 })
  if (room.gallery) {
    const { side, start } = room.gallery
    for (const k of [0.25, 0.75]) {
      taken.push({ x: side * (w / 2 - 0.58), z: start + (deep - start) * k, w: 0.58, d: 0.68 })
    }
  }
  const fits = (key: ItemKey, x: number, z: number, turn: number, star: boolean, display?: 'pull' | 'push'): boolean => {
    const [hx, , hz] = ITEMS[key].half, c = Math.abs(Math.cos(turn)), s = Math.abs(Math.sin(turn)), half = { w: c * hx + s * hz, d: s * hx + c * hz }, side = w / 2 - 0.16 - half.w
    if (side < 0 || hi - half.d < lo + half.d) return false
    // slots are asked for in shares of the space that is left
    const at: Box = { x: x * side, z: lo + half.d + z * (hi - lo - half.d * 2), ...half }
    if (display && !out.length && at.z < 1.8) return false
    if (taken.some((t) => hits(at, t, 0.08)) || hits(at, doorway, star ? 0.1 : 0) || inSwing(room, at, display === 'pull')) return false
    taken.push(at)
    out.push({ key, x: at.x, z: at.z, turn, lift: 0 })
    return true
  }
  const flip = r.chance(0.5) ? -1 : 1, near = room.door === 'front' ? 1 : 0
  const face = room.shop || room.aisle ? away : Math.PI - away
  const seat = keys.includes('telly') ? keys.findIndex(k => SOFTS.has(k)) : -1
  keys.forEach((key, i) => {
    const jitter = r.range(-0.22, 0.22)
    // The centrepiece faces the visitor. Against the wall the handles and
    // controls must face into the room, even on the same side as the door.
    const round: [number, number, number][] = [
      [-flip, 1 - near, away], [flip, 1 - near, away],
      [-flip, r.range(0.35, 0.65), (flip * Math.PI) / 2], [flip, r.range(0.35, 0.65), (flip * Math.PI) / -2],
      [-flip, near, Math.PI - away], [flip, near, Math.PI - away], [-flip, 0.75, 0], [flip, 0.25, Math.PI],
    ]
    const spots: [number, number, number][] = i === 0 && !room.aisle && !compact
      ? [[flip * r.range(0, 0.5), r.range(0.4, 0.62), face + jitter], [flip * -0.6, 0.5, face], [0, 0.5, face], [0, 0.5, away + Math.PI / 2]]
      : round
    if (room.aisle && i < 2 && seat < 0 && !compact) {
      // Visitors walk from street to yard. Keep the feature in front of
      // them as they enter, even in the rooms with a door at each end.
      if (room.shop && key === 'fitting' && fits(key, 1, .78, -.52, false)) return
      // Put the companion on the other side of the aisle, so a wardrobe
      // can't hide the skeleton. Work towards the door in short rooms.
      const side = out[0] ? -Math.sign(out[0].x) : -flip
      const back = Math.min(.87 + .22 * jitter, 5.4 / deep) - i * .08
      for (const pull of ['pull', 'push'] as const) for (const angles of [[.41 + .42 * jitter, .16, 0], [Math.PI / 2]]) {
        for (let k = 10; k >= 2; k--) for (const angle of angles) {
          const z = back * k / 10
          if (fits(key, side, z, -side * angle, false, pull) || (!i && fits(key, -side, z, side * angle, false, pull))) return
        }
      }
    }
    if (room.aisle && i >= 2) {
      for (const [x, z, turn] of round) if (fits(key, x, z, turn, false, 'pull')) return
    }
    // Make a sightline across the room. Keep any bed or chest by the
    // window, clear of both the screen and the hall door.
    if (seat >= 0 && !compact) {
      if (i === seat || key === 'telly') {
        const side = i === seat ? -flip : flip
        const edge = w / 2 - 0.16 - ITEMS[key].half[2]
        const travel = hi - lo - 2 * ITEMS[key].half[0]
        const offset = keys.includes('bed') && travel > 1 ? (1 - 2 * near) * 0.46 / travel : 0
        if (edge > 0.38) spots.unshift([side * (1 - 0.36 / edge), 0.5 + offset, -side * Math.PI / 2])
      } else if (i === 0) spots.unshift([0, near, face])
    }
    if (compact) {
      for (const turn of [face, away + Math.PI / 2]) for (const dx of [-flip, flip]) {
        for (let j = 0; j <= 12; j++) if (fits(key, dx, near ? j / 12 : 1 - j / 12, turn, false)) return
      }
    }
    for (const [x, z, turn] of spots) if (fits(key, x, z, turn, i === 0 && !room.aisle)) return
    // In a narrow room a big item may need to face the door at the far wall.
    if (i === 0 && !room.aisle) for (const turn of [face, away + Math.PI / 2]) if (fits(key, 0, 1 - near, turn, false)) return
  })
  return out
}
