import { PlaneGeometry, RingGeometry } from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK, PATTERN, type Look } from '../gfx/surface.ts'
import type { Shape } from '../physics/thing.ts'
import { ROOM, WALL, type Bay } from './facade.ts'
import { callPoint, FireAlarm } from './fire-alarm.ts'
import { FLIGHT, HALL_END, PIER, type Well } from './interiors.ts'
import { directions, landingPlate, numberPlate } from './plates.ts'
import { INDOORS, picture, plain, type Decor } from './rooms/decor.ts'
import { bulletin, chalk, harbour, landscape, map, portrait } from './rooms/prints.ts'
import type { BuildingSpec, Tenants } from './specs.ts'

const OAK = 0x855032, BRASS = 0xddae61, INK = 0x293348, CREAM = 0xf7e5c6
const TRIM = [0x35706b, 0x344a66, 0x83503b, 0x655275, 0x916529, 0x416750, 0x8d3947, 0x3e607f] as const
const RUNNER: Look = [0.92, 0, 0.19, PATTERN.diamonds]
const TREAD: Look = [0.65, 0, 0.16, PATTERN.wood]
const width = 2 * FLIGHT
const TILE = new PlaneGeometry(), LINE = 0xffc242, HORIZONTAL = { rx: -Math.PI / 2 }
const CURVE = new RingGeometry(0.231, 0.309, 8, 1, 0, Math.PI / 2)
const INLAY: Look = [0.66, 0.08, 0.48, 0]

/** Follow one line round each switchback. At the foot of the tower it
 * turns off to the street instead of meeting another set of stairs. */
export function bend(b: Batch, span: number, entry = false): void {
  const edge = span - 0.27
  for (const e of entry ? [1] : [-1, 1]) {
    b.put(TILE, LINE, INLAY, e * span, 0.019, -0.195, { ...HORIZONTAL, s: [0.078, 0.39, 1] })
    b.put(CURVE, LINE, INLAY, e * edge, 0.019, -0.39, { ...HORIZONTAL, rz: e > 0 ? 0 : Math.PI / 2 })
  }
  const start = entry ? -0.039 : -edge
  b.put(TILE, LINE, INLAY, (edge + start) / 2, 0.019, -0.66, { ...HORIZONTAL, s: [edge - start, 0.078, 1] })
  if (entry) b.put(TILE, LINE, INLAY, 0, 0.019, -1.049, { ...HORIZONTAL, s: [0.078, 0.7, 1] })
}

/** The runner and dado change together. Coming down, you can see the colour
 * of the next floor on the turn before you reach its number. */
export function hallway(spec: BuildingSpec, level: number): Decor {
  const ground = Math.abs(Math.round(spec.x + spec.z)) % 4
  const second = TRIM[(ground + level * 3) % TRIM.length] ?? TRIM[0]
  return { ...plain(0xf2ddba), second, dado: 1.15 }
}

/** The public buildings buy fluorescent tubes. The hotel splashed out. */
function fixture(b: Batch, tenants: Tenants): void {
  if (tenants === 'offices' || tenants === 'council') {
    b.box(1.24, 0.14, 0.35, 0, 0.08, 0, INK, INDOORS, 0)
    for (const e of [-1, 1]) b.box(1.14, 0.065, 0.104, 0, 0.001, e * 0.076, 0xfbf6e1, LOOK.lamp, 0)
  } else if (tenants === 'flats') {
    b.cyl(0.19, 0.255, 0.104, 0, 0.098, 0, INK, INDOORS, 16)
    b.cyl(0.26, 0.26, 0.028, 0, 0.045, 0, BRASS, LOOK.metal, 16)
    b.cyl(0.238, 0.137, 0.102, 0, -0.013, 0, 0xffe3a0, LOOK.lamp, 16)
  } else {
    b.box(0.79, 0.13, 0.45, 0, 0.1, 0, INK, INDOORS, 0)
    for (const e of [-1, 1]) b.box(0.72, 0.045, 0.42, 0, -0.018 + e * 0.086, 0, BRASS, LOOK.metal, 0)
    b.box(0.664, 0.18, 0.37, 0, -0.022, 0, 0xffdc93, LOOK.lamp, 0)
    for (const e of [-1, 1]) b.box(0.038, 0.16, 0.43, e * 0.223, -0.018, 0, BRASS, LOOK.metal, 0)
  }
}

/** Ceiling lights, a bound carpet and skirting run all the way along the hall. */
export function corridor(b: Batch, bay: Bay, paper: Decor, exit: boolean, tenants: Tenants): void {
  const { x, y0, y1, w } = bay, z = -(HALL_END + ROOM) / 2, d = HALL_END - ROOM
  b.box(w, 0.3, d, x, y0, z, CREAM, INDOORS, 0)
  b.box(w, 0.012, d - 0.08, x, y0 + 0.156, z, OAK, TREAD, 0)
  b.box(w, 0.012, d - 0.46, x, y0 + 0.168, z, paper.second, RUNNER, 0)
  for (const e of [-1, 1]) {
    b.box(w, 0.006, 0.046, x, y0 + 0.177, z + e * (d / 2 - 0.34), BRASS, INDOORS, 0)
    b.box(w, 0.14, 0.1, x, y1 - 0.33, z + e * (d / 2 - 0.11), CREAM, INDOORS, 0)
  }
  b.at(x, y1 - 0.31, z, 0, () => fixture(b, tenants))
  if (exit) {
    // Gold threshold bars mark the public way out in either direction.
    for (const e of [-1, 1]) b.box(1.32, 0.018, 0.11, x, y0 + 0.178, z + e * 0.47, 0xffce4f, LOOK.glow, 0)
  }
}

/** A fleck of brass at each tread edge and a deep stringer underneath.
 * The capsule rides a continuous surface through the centres of the treads. */
export function flight(b: Batch, shapes: Shape[], x: number, from: number, turn: number, rise: number, side: number, start = HALL_END, span = FLIGHT): void {
  const run = turn - start, steps = Math.ceil(rise / 0.2), going = run / steps, up = rise / steps
  const cx = x + side * span / 2, cy = from + rise / 2, z = -(turn + start) / 2
  const rx = -side * Math.atan2(rise, run), length = Math.hypot(run, rise)
  const drop = 0.09 / Math.cos(rx)
  shapes.push({ kind: 'box', half: [span / 2, 0.09, length / 2], at: [cx, cy - drop, z], rx,
    treads: { bottom: from, up, count: steps, lip: .027 } })
  // The stepped ends stand proud of the support. Matching widths shimmer
  // where the angled board meets each riser when seen from the other flight.
  b.box(span - 0.052, 0.17, length, cx, cy - drop, z, 0x99653e, TREAD, 0, { rx })
  // Wall stringer and brass rail brackets follow the rake of the treads.
  b.box(0.066, 0.18, length, x + side * (span - 0.09), cy + 0.09, z, OAK, TREAD, 0, { rx })
  for (const k of [-0.28, 0.28]) {
    b.box(0.085, 0.085, 0.055, x + side * (span - 0.104), cy + 0.81 + k * rise, z + k * side * run, BRASS, LOOK.metal, 0)
  }
  for (let i = 0; i < steps; i++) {
    const top = from + up * (i + 0.5), at = -(side < 0 ? start + going * (i + 0.5) : turn - going * (i + 0.5))
    b.box(span - 0.022, up + 0.04, going, cx, top - up / 2 - 0.02, at, 0xc69966, TREAD, 0)
    b.box(span, 0.036, going + 0.012, cx, top + 0.006, at, OAK, TREAD, 0)
    b.box(span - 0.14, 0.012, 0.035, cx, top + 0.03, at - side * (going / 2 - 0.026), BRASS, INDOORS, 0)
    b.put(TILE, LINE, INLAY, cx, top + 0.029, at, { ...HORIZONTAL, s: [0.078, going, 1] })
    b.put(TILE, LINE, INLAY, cx, top - up / 2, at - side * (going / 2 + 0.004), { ry: side < 0 ? 0 : Math.PI, s: [0.078, up, 1] })
    b.box(0.029, 0.88, 0.029, x + side * 0.039, top + 0.45, at, INK, INDOORS, 0)
  }
  for (const rail of [x + side * 0.039, x + side * (span - 0.13)]) {
    b.box(0.082, 0.08, length, rail, cy + 0.89, z, OAK, TREAD, 0, { rx })
    b.box(0.047, 0.036, length, rail, cy + 0.845, z, BRASS, INDOORS, 0, { rx })
    for (const end of [-1, 1]) {
      const y = cy + end * rise / 2, p = z + end * side * run / 2
      b.box(0.081, 0.93, 0.081, rail, y + 0.46, p, INK, INDOORS, 0)
      b.box(0.094, 0.042, 0.094, rail, y + 0.927, p, BRASS, LOOK.metal, 0)
    }
  }
}

/** A second passage links the back offices. Keep the open-plan conference
 * floor continuous under its matching carpet. */
function gallery(b: Batch, spec: BuildingSpec, well: Well, y0: number, y1: number, level: number, shapes: Shape[]): void {
  const { x, end } = well, tail = spec.d - end, z = -(spec.d + end) / 2, height = y1 - y0
  const deck = level === 2 ? y0 - 0.06 : y0
  shapes.push({ kind: 'box', half: [FLIGHT, 0.15, tail / 2], at: [x, deck, z] })
  b.box(width, 0.3, tail, x, deck, z, CREAM, INDOORS, 0)
  if (level === 2) return
  const paint = hallway(spec, level)
  b.box(width, 0.15, tail, x, y1 - 0.24, z, CREAM, INDOORS, 0)
  b.box(width, 0.012, tail, x, y0 + 0.156, z, OAK, TREAD, 0)
  b.box(width - 0.47, 0.015, tail - 0.59, x, y0 + 0.169, z, paint.second, RUNNER, 0)
  const mid = (y0 + y1) / 2, lintel = y0 + 2.65
  for (const e of [-1, 1]) {
    const side = x + e * FLIGHT
    b.box(0.04, 0.01, tail - 1, x + e * (FLIGHT - 0.37), y0 + 0.181, z, BRASS, INDOORS, 0)
    b.box(0.39, 0.14, 0.93, x, y1 - 0.37, z + e * tail * 0.25, INK, INDOORS, 0)
    b.box(0.32, 0.045, 0.8, x, y1 - 0.45, z + e * tail * 0.25, 0xffe2a3, LOOK.lamp, 0)
    for (const dz of [end + PIER / 2, -z, spec.d - PIER / 2]) {
      shapes.push({ kind: 'box', half: [0.09, height / 2, PIER / 2], at: [side, mid, -dz] })
      b.box(0.18, height, PIER, side, mid, -dz, CREAM, INDOORS, 0)
      b.box(0.215, 1.09, PIER, side, y0 + 0.66, -dz, paint.second, INDOORS, 0)
      b.box(0.24, 0.11, PIER, side, y0 + 1.19, -dz, OAK, TREAD, 0)
      for (const edge of [-1, 1]) b.box(0.228, 2.54, 0.08, side, y0 + 1.41, -dz + edge * (PIER / 2 - 0.04), OAK, TREAD, 0)
    }
    shapes.push({ kind: 'box', half: [0.09, (y1 - lintel) / 2, tail / 2], at: [side, (y1 + lintel) / 2, z] })
    b.box(0.165, y1 - lintel, tail, side, (y1 + lintel) / 2, z, CREAM, INDOORS, 0)
    b.box(0.23, 0.1, tail, side, lintel + 0.05, z, OAK, TREAD, 0)
    b.at(side - e * 0.094, 0, z, -e * Math.PI / 2, () => numberPlate(b, 100 * level + (e < 0 ? 2 : 4), 0, y0 + 1.74, true))
    b.at(x, y0 + 1.86, e < 0 ? -end - 0.097 : -spec.d + WALL + 0.05, e < 0 ? Math.PI : 0, () =>
      picture(b, { ...paint, art: ['landscape', 'graph'] }, e < 0 ? 0 : 1, 0, 0, 0))
  }
}

/** The newel and brass rail continue along the turn. A light over each
 * board and a change of subject make the storeys easier to tell apart. */
function landingWall(b: Batch, length: number, trim: number, seed: number, right: boolean, alarm?: (along: number) => void): void {
  const half = length / 2, spaces = Math.floor(length / 1.52) || 1
  const middle = Math.floor((spaces - 1) / 2)
  b.box(length, 1.415, .027, 0, 1.665, -.013, CREAM, INDOORS, 0)
  b.box(length, .058, .057, 0, 2.397, .001, OAK, TREAD, 0)
  b.box(.045, 1.404, .054, (right ? 1 : -1) * (half - .021), 1.67, .004, OAK, TREAD, 0)
  b.box(length - .05, .021, .046, 0, .892, .014, BRASS, INDOORS, 0)
  const frames = Math.ceil(length / .68)
  for (let i = 0; i <= frames; i++) {
    b.box(.041, .785, .039, (length - .083) * (i / frames - .5), .511, .008, trim, INDOORS, 0)
  }
  const art = [harbour, landscape, portrait, chalk, map] as const
  for (let i = 0; i < spaces; i++) {
    const at = (i + .5) * length / spaces - half
    if (alarm && !i) {
      b.at(at, 0, 0, 0, () => callPoint(b))
      alarm(at)
      continue
    }
    const main = right && i === middle
    const offset = right ? (i < middle ? i : i - 1) : spaces - 1 + i
    b.at(at, 1.568, .028, 0, () => {
      if (main) bulletin(b, seed, trim)
      else art[(seed + offset) % art.length]!(b, trim, BRASS, seed + i)
    }, main ? 1 : .92)
    b.box(.119, .137, .064, at, 2.239, .022, INK, INDOORS, 0)
    b.box(.073, .055, .15, at, 2.248, .101, BRASS, LOOK.metal, 0)
    b.box(.62, .099, .126, at, 2.247, .182, OAK, TREAD, 0)
    b.box(.571, .052, .117, at, 2.203, .202, 0xffdf93, LOOK.lamp, 0)
    for (const e of [-1, 1]) b.box(.035, .108, .144, at + .303 * e, 2.24, .181, BRASS, LOOK.metal, 0)
  }
}

/** A flight comes away with the floor at its foot. The last level gets a guard
 * in place of the missing up flight. The outside wall is part of the shell. */
export function stairs(b: Batch, spec: BuildingSpec, well: Well, y0: number, y1: number, level: number, top: boolean,
  mount: (at: [number, number, number]) => void): Shape[] {
  const { x, end, run } = well, d = end - HALL_END, turn = HALL_END + run
  const deck = spec.roof === 'bare' && y1 === spec.h
  const foot = y0 + 0.15, height = y1 - y0, rise = (height - (deck ? .05 : 0)) / 2, mid = y0 + height / 2
  const shapes: Shape[] = []
  const box = (w: number, h: number, length: number, a: number, y: number, z: number): void => {
    shapes.push({ kind: 'box', half: [w / 2, h / 2, length / 2], at: [a, y, z] })
  }
  for (const e of [-1, 1]) {
    const side = x + e * FLIGHT, z = -HALL_END - d / 2
    box(0.14, height, d, side, mid, z)
    b.box(0.14, height, d, side, mid, z, 0xe8d6b6, INDOORS, 0)
  }
  if (end < spec.d) {
    box(width, height, 0.16, x, mid, -end)
    b.box(width, height, 0.16, x, mid, -end, 0xf1d7b4, INDOORS, 0)
    gallery(b, spec, well, y0, y1, level, shapes)
  }
  if (!level) {
    box(width, 0.3, d, x, y0, -HALL_END - d / 2)
    b.box(width, 0.3, d, x, y0, -HALL_END - d / 2, OAK, TREAD, 0)
    box(FLIGHT, height - 0.16, 0.12, x + FLIGHT / 2, mid - 0.08, -HALL_END - 0.06)
    b.box(FLIGHT, height - 0.16, 0.12, x + FLIGHT / 2, mid - 0.08, -HALL_END - 0.06, 0xe8d6b6, INDOORS, 0)
    // Stair pictogram, pointing up.
    b.box(0.78, 0.7, 0.05, x + FLIGHT / 2, foot + 1.5, -HALL_END + 0.026, INK, LOOK.paint, 0)
    for (let i = 0; i < 4; i++) {
      const h = 0.11 * (i + 1)
      b.box(0.12, h, 0.02, x + FLIGHT / 2 + (i - 1.5) * 0.12, foot + 1.28 + h / 2, -HALL_END + 0.065, CREAM, LOOK.glow, 0)
    }
  }
  // Visible from either end of the hall, just above a visitor's reach.
  const sign = foot + 2.38, hook = -HALL_END + 0.58
  b.box(0.06, height - 2.54, 0.045, x, (sign + y1) / 2, hook, INK, INDOORS, 0)
  for (const e of [-1, 1]) b.at(x + e * 0.013, sign, hook, e * Math.PI / 2, () => landingPlate(b, level))
  if (top) {
    const a = x - FLIGHT / 2, z = -HALL_END - 0.05, centre = -(HALL_END + end) / 2
    b.box(width, 0.15, d, x, y1 - 0.22, centre, CREAM, INDOORS, 0)
    for (const e of [-1, 1]) b.box(0.13, 0.085, d, x + e * (FLIGHT - 0.12), y1 - 0.32, centre, 0xdfba89, INDOORS, 0)
    b.box(0.96, 0.13, 0.58, x, y1 - 0.35, centre, INK, INDOORS, 0)
    b.box(0.85, 0.055, 0.49, x, y1 - 0.431, centre, 0xffe4ac, LOOK.lamp, 0)
    box(FLIGHT, 1.05, 0.1, a, foot + 0.525, z)
    b.box(FLIGHT, 0.08, 0.095, a, foot + 1.04, z, OAK, TREAD, 0)
    for (let i = 0; i <= 6; i++) b.box(0.045, 1.02, 0.045, x - FLIGHT * i / 6, foot + 0.51, z, INK, INDOORS, 0)
    return shapes
  }
  const landing = end - turn
  box(width, 0.23, landing, x, foot + rise - 0.115, -turn - landing / 2)
  b.box(width, 0.23, landing, x, foot + rise - 0.115, -turn - landing / 2, 0xc39168, TREAD, 0)
  b.at(x, foot + rise, -turn, 0, () => bend(b, FLIGHT / 2))
  b.box(width - 0.19, 0.04, 0.12, x, foot + rise + 0.02, -turn - 0.06, BRASS, INDOORS, 0)
  box(0.09, height, run, x, mid, -(HALL_END + turn) / 2)
  // At the last storey the rail is exposed above the slab on the open side.
  const angle = -Math.atan2(rise, run)
  shapes.push({ kind: 'box', half: [0.074, 0.45 * Math.cos(angle), Math.hypot(run, rise) / 2],
    at: [x, foot + rise * 1.5 + 0.45, -(HALL_END + turn) / 2], rx: angle })
  flight(b, shapes, x, foot, turn, rise, -1)
  flight(b, shapes, x, foot + rise, turn, rise, 1)
  const back = end < spec.d ? 0.085 : WALL + 0.041, rear = -end + back, floor = foot + rise
  const trim = hallway(spec, level).second
  const seed = Math.round(Math.abs(spec.x * 7.53 + spec.z * 2.19)) + 17 * level
  const rug = landing - back - .44, centre = -turn - .19 - rug / 2
  b.box(width - .61, .009, rug, x, floor + .005, centre, trim, RUNNER, 0)
  for (const e of [-1, 1]) {
    b.box(.028, .004, rug - .187, x + e * (FLIGHT - .403), floor + .011, centre, BRASS, INDOORS, 0)
    b.box(width - .828, .004, .028, x, floor + .011, centre + e * (rug / 2 - .108), BRASS, INDOORS, 0)
  }
  b.box(width - 0.14, 0.91, 0.04, x, floor + 0.455, rear + 0.02, trim, INDOORS, 0)
  b.box(width - 0.12, 0.072, 0.09, x, floor + 0.94, rear + 0.05, OAK, TREAD, 0)
  b.box(width - 0.12, 0.13, 0.065, x, floor + 0.066, rear + 0.035, OAK, TREAD, 0)
  for (const e of [-1, 1]) {
    const edge = x + e * (FLIGHT - 0.083), len = landing - back, z = -turn - len / 2
    const face = edge - e * .009
    const alarm = !level && e < 0 ? (at: number) => mount(FireAlarm.mount(face, floor, z - at, shapes)) : undefined
    b.at(face, floor, z, -e * Math.PI / 2, () => landingWall(b, len, trim, seed, e > 0, alarm))
    b.box(0.037, 0.91, len, edge, floor + 0.455, z, trim, INDOORS, 0)
    b.box(0.061, 0.07, len, edge - e * 0.01, floor + 0.94, z, OAK, TREAD, 0)
    b.box(0.066, 0.13, len, edge - e * 0.01, floor + 0.066, z, OAK, TREAD, 0)
  }
  // This wall spans two storeys. Give the signs and their surround one
  // pool of light so there is no horizontal seam across the lettering.
  b.box(width - 0.146, 1.46, 0.032, x, floor + 1.68, rear + 0.008, CREAM, INDOORS, 0)
  b.box(width - 0.14, 0.05, 0.05, x, floor + 2.42, rear + 0.021, OAK, TREAD, 0)
  for (const e of [-1, 1]) b.at(x + e * FLIGHT * 0.445, floor + 1.45, rear + 0.026, 0, () => directions(b, e < 0 ? deck ? 'R' : level + 1 : level, -e))
  b.box(0.82, 0.22, 0.09, x, floor + 2.1, rear + 0.04, INK, INDOORS, 0)
  b.box(0.7, 0.14, 0.065, x, floor + 2.1, rear + 0.105, 0xffd68b, LOOK.lamp, 0)
  return shapes
}
