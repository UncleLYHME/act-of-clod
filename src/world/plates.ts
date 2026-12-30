import { Path, Shape, ShapeGeometry } from 'three'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'

const BRASS = 0xe1ae5e, INK = 0x183249, IVORY = 0xffedb8

// Flat signwriter's figures. The punched counters and angled corners read
// clearly at the other end of a corridor, even at the phone detail setting.
const figures: Record<string, number[][]> = {
  S: [[0,2, 0,4, 2.4,4, 2.4,2.9, 3,2.2, 5,2.2, 5.6,2.9, 5.6,4.4, 5,5, 2,5, 0,7, 0,10, 2,12, 6,12, 8,10, 8,8.3, 5.6,8.3, 5.6,9.2, 5,9.8, 3,9.8, 2.4,9.2, 2.4,7.8, 3,7.2, 6,7.2, 8,5.2, 8,2, 6,0, 2,0]],
  U: [[0,2, 0,12, 2.4,12, 2.4,3.1, 3.2,2.3, 4.8,2.3, 5.6,3.1, 5.6,12, 8,12, 8,2, 6,0, 2,0]],
  R: [[0,0, 0,12, 6,12, 8,10, 8,6.2, 6,4.2, 8,0, 5.3,0, 3.4,4.2, 2.4,4.2, 2.4,0], [2.4,6.4, 5,6.4, 5.6,7, 5.6,9.2, 5,9.8, 2.4,9.8]],
  H: [[0,0, 0,12, 2.4,12, 2.4,7.2, 5.6,7.2, 5.6,12, 8,12, 8,0, 5.6,0, 5.6,4.9, 2.4,4.9, 2.4,0]],
  A: [[0,0, 0,9.8, 2.2,12, 5.8,12, 8,9.8, 8,0, 5.6,0, 5.6,4, 2.4,4, 2.4,0], [2.4,6.2, 5.6,6.2, 5.6,9, 4.8,9.8, 3.2,9.8, 2.4,9]],
  P: [[0,0, 0,12, 6,12, 8,10, 8,6.2, 6,4.2, 2.4,4.2, 2.4,0], [2.4,6.4, 5,6.4, 5.6,7, 5.6,9.2, 5,9.8, 2.4,9.8]],
  W: [[0,12, 2.2,12, 2.2,4.5, 3.3,7, 4.7,7, 5.8,4.5, 5.8,12, 8,12, 8,0, 5.7,0, 4,3.4, 2.3,0, 0,0]],
  C: [[0,2, 0,10, 2,12, 6,12, 8,10, 8,8, 5.6,8, 5.6,9.2, 5,9.8, 3,9.8, 2.4,9.2, 2.4,2.8, 3,2.2, 5,2.2, 5.6,2.8, 5.6,4, 8,4, 8,2, 6,0, 2,0]],
  D: [[0,0, 0,12, 5.4,12, 8,9.4, 8,2.6, 5.4,0], [2.4,2.2, 4.4,2.2, 5.6,3.4, 5.6,8.6, 4.4,9.8, 2.4,9.8]],
  F: [[0,0, 0,12, 8,12, 8,9.7, 2.5,9.7, 2.5,7.1, 7,7.1, 7,4.8, 2.5,4.8, 2.5,0]],
  L: [[0,0, 0,12, 2.5,12, 2.5,2.3, 8,2.3, 8,0]],
  N: [[0,0, 0,12, 2.3,12, 5.7,5, 5.7,12, 8,12, 8,0, 5.7,0, 2.3,7, 2.3,0]],
  V: [[2.6,0, 0,12, 2.5,12, 4,4, 5.5,12, 8,12, 5.4,0]],
  0: [[0,2, 0,10, 2,12, 6,12, 8,10, 8,2, 6,0, 2,0], [2.4,3, 3,2, 5,2, 5.6,3, 5.6,9, 5,10, 3,10, 2.4,9]],
  1: [[1,0, 1,2, 3,2, 3,9, 1,8, 1,10.5, 4,12, 5.5,12, 5.5,2, 7.5,2, 7.5,0]],
  2: [[0,0, 0,3, 5.5,8, 5.5,9.4, 5,10, 3,10, 2.4,9.4, 2.4,8, 0,8, 0,10, 2,12, 6,12, 8,10, 8,7.3, 2.6,2.2, 8,2.2, 8,0]],
  3: [[0,2, 0,3.6, 2.4,3.6, 2.4,2.8, 3,2, 5,2, 5.6,2.8, 5.6,4.5, 5,5.2, 2.8,5.2, 2.8,7.2, 5,7.2, 5.6,8, 5.6,9.4, 5,10, 3,10, 2.4,9.4, 2.4,8.6, 0,8.6, 0,10, 2,12, 6,12, 8,10, 8,7.4, 6.7,6.2, 8,5, 8,2, 6,0, 2,0]],
  4: [[4.6,0, 4.6,2.7, 0,2.7, 0,5.3, 4,12, 7,12, 7,5, 8.5,5, 8.5,2.7, 7,2.7, 7,0], [2,5, 4.6,5, 4.6,9.5]],
  5: [[0,2, 0,3.6, 2.4,3.6, 2.4,2.8, 3,2.1, 5,2.1, 5.6,2.8, 5.6,5, 5,5.7, 0,5.7, 0,12, 8,12, 8,9.9, 2.4,9.9, 2.4,7.7, 6.1,7.7, 8,5.9, 8,2, 6,0, 2,0]],
  6: [[0,2, 0,8.5, 3.8,12, 7,12, 2.4,7.6, 6,7.6, 8,5.8, 8,2, 6,0, 2,0], [2.4,2.8, 3,2.1, 5,2.1, 5.6,2.8, 5.6,4.9, 5,5.6, 2.4,5.6]],
  7: [[1.1,0, 5.4,9.7, 2.4,9.7, 2.4,8.3, 0,8.3, 0,12, 8,12, 8,9.7, 3.8,0]],
  8: [[0,2, 0,4.8, 1.4,6.2, 0,7.6, 0,10, 2,12, 6,12, 8,10, 8,7.6, 6.6,6.2, 8,4.8, 8,2, 6,0, 2,0], [2.4,2.2, 5.6,2.2, 5.6,5, 2.4,5], [2.4,7.2, 5.6,7.2, 5.6,9.8, 2.4,9.8]],
  G: [[0,2, 0,10, 2,12, 6,12, 8,10, 8,8.5, 5.6,8.5, 5.6,9.8, 2.4,9.8, 2.4,2.2, 5.6,2.2, 5.6,4.8, 4,4.8, 4,6.8, 8,6.8, 8,2, 6,0, 2,0]],
  E: [[0,0, 0,12, 8,12, 8,9.7, 2.5,9.7, 2.5,7.2, 7,7.2, 7,5, 2.5,5, 2.5,2.3, 8,2.3, 8,0]],
  X: [[0,0, 2.6,6, 0,12, 2.7,12, 4,8.5, 5.3,12, 8,12, 5.4,6, 8,0, 5.3,0, 4,3.7, 2.7,0]],
  I: [[1,0, 1,2, 2.8,2, 2.8,10, 1,10, 1,12, 7,12, 7,10, 5.2,10, 5.2,2, 7,2, 7,0]],
  T: [[2.7,0, 2.7,9.6, 0,9.6, 0,12, 8,12, 8,9.6, 5.3,9.6, 5.3,0]],
  '>': [[-2,4.5, 5,4.5, 2,1.5, 4,0, 10,6, 4,12, 2,10.5, 5,7.5, -2,7.5]],
}

function punch(path: Path, points: number[]): void {
  for (let i = 0; i < points.length; i += 2) {
    const x = (points[i] ?? 0) - 4, y = (points[i + 1] ?? 0) - 6
    if (i) path.lineTo(x, y)
    else path.moveTo(x, y)
  }
  path.closePath()
}
const type = new Map<string, ShapeGeometry>()
export function letter(key: string): ShapeGeometry {
  if (key === 'O') key = '0'
  const made = type.get(key)
  if (made) return made
  const shape = new Shape()
  figures[key]?.forEach((points, i) => {
    const path = i ? new Path() : shape
    punch(path, points)
    if (i) shape.holes.push(path)
  })
  const geo = new ShapeGeometry(shape)
  type.set(key, geo)
  return geo
}

function text(b: Batch, name: string, size: number, x: number, y: number, z: number, dark = false): void {
  const step = size * 0.86
  Array.from(name).forEach((ch, i) => b.put(letter(ch === '9' ? '6' : ch), dark ? INK : IVORY, dark ? LOOK.paint : LOOK.glow,
    x + (i - (name.length - 1) / 2) * step, y, z, { s: size / 12, rz: ch === '9' ? Math.PI : 0 }))
}

/** Baked into the bumper mesh, including the two retaining bolts. */
export function registration(b: Batch, tag: string, y: number, z: number): void {
  b.at(0, y, z, z < 0 ? Math.PI : 0, () => {
    text(b, tag, 0.082, 0, 0, 0.003, true)
    for (const side of [-1, 1]) b.box(0.015, 0.015, 0.007, side * 0.223, 0, 0.003, INK, LOOK.metal, 0)
  })
}

/** The enamel plaque stays on the wall when the door comes off. */
export function numberPlate(b: Batch, n: number, x: number, y: number, flat = false): void {
  const name = String(n || 'G'), w = name.length > 2 ? 0.54 : 0.44
  b.box(w, 0.32, 0.044, x, y, 0.023, BRASS, LOOK.metal, flat ? 0 : 0.02)
  b.box(w - 0.034, 0.286, 0.016, x, y, 0.045, INK, LOOK.gloss, 0)
  text(b, name, 0.172, x, y, 0.056)
}

/** A projecting sign, so the staircase is visible along both approaches. */
export function landingPlate(b: Batch, level: number): void {
  b.box(0.68, 0.35, 0.042, 0, 0, 0.009, BRASS, LOOK.metal, 0)
  b.box(0.648, 0.318, 0.024, 0, 0, 0.035, INK, LOOK.paint, 0)
  text(b, String(level || 'G'), 0.197, 0.146, 0, 0.05)
  for (let i = 0; i < 4; i++) {
    const h = 0.049 * (i + 1)
    b.box(0.053, h, 0.008, -0.23 + 0.052 * i, h / 2 - 0.098, 0.049, 0xffc242, LOOK.glow, 0)
  }
}

export function exitPlate(b: Batch, y: number): void {
  b.box(0.95, 0.32, 0.07, 0, y, 0.03, INK, LOOK.paint, 0)
  b.box(0.91, 0.28, 0.02, 0, y, 0.07, 0x14744e, LOOK.glow, 0)
  text(b, 'EXIT', 0.19, 0, y, 0.085)
}

/** The tower only has one direction of travel from each side of a landing. */
export function turnPlate(b: Batch, side: number, stage: number): void {
  const exit = side > 0 && stage === 0
  const w = exit ? 0.88 : 0.63, ink = side < 0 ? 0xffc65a : IVORY
  b.box(w, 0.46, 0.054, 0, 0, 0.03, BRASS, LOOK.metal, 0)
  b.box(w - 0.036, 0.424, 0.023, 0, 0, 0.062, exit ? 0x14744e : INK, exit ? LOOK.glow : LOOK.paint, 0)
  text(b, exit ? 'EXIT' : String(stage - side || 'G'), exit ? 0.147 : 0.225, side * 0.13, 0, 0.08)
  b.put(letter('>'), ink, LOOK.glow, -side * (exit ? 0.272 : 0.105), 0, 0.08, {
    s: exit ? 0.017 : 0.021, rz: exit ? Math.PI : side < 0 ? 0.63 : Math.PI + 0.63,
  })
}

/** Each flight faces the number and direction of the floor it leads to. */
export function directions(b: Batch, floor: number | 'R', direction: number, flat = false): void {
  b.box(0.45, 0.263, 0.023, 0, 0, 0.013, BRASS, LOOK.metal, 0)
  b.box(0.421, 0.234, 0.015, 0, 0, 0.029, INK, LOOK.paint, 0)
  text(b, String(floor || 'G'), 0.153, -direction * 0.098, 0, 0.041)
  b.put(letter('>'), floor ? 0xffd447 : IVORY, LOOK.glow, direction * 0.094, 0, 0.041,
    { s: 0.014, rz: (direction < 0 ? Math.PI : 0) + (flat ? 0 : 0.59) })
}
