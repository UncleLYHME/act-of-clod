import { Shape, ShapeGeometry } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'

const bone = 0xffeed2, ink = 0x332839
const prints = [
  [0xf3ab68, 0x51375e, 0xd55346, 0xffde84],
  [0x438ba7, 0x193b5a, 0x80b089, 0xfbf1c6],
  [0xf4d2af, 0x712438, 0x2e7973, 0xe56944],
  [0x28274c, 0x151d39, 0x79568b, 0xdfcfa5],
] as const

/** Eight prints cut from the same four inks. Build the silhouettes
 * directly in the picture plane so the paper has a clean margin. */
export function woodcut(b: Batch, n: number) {
  const [sky, water, hill, sun] = prints[n % prints.length]!
  const w = 1.674, h = 1.067
  const cut = (c: number, z: number, ...points: [number, number][]) => {
    const shape = new Shape()
    shape.moveTo(...points[0]!)
    for (let i = 1; i < points.length; ++i) shape.lineTo(...points[i]!)
    b.put(new ShapeGeometry(shape), c, LOOK.matte, 0, 0, z)
  }
  const circle = (r: number, x: number, y: number, z: number, c: number) =>
    b.cyl(r, r, .009, x, y, z, c, LOOK.matte, 30, { rx: Math.PI / 2 })
  b.box(3.751, 2.54, .082, 0, 0, 0, ink, LOOK.wood, .011)
    .box(3.68, 2.47, .027, 0, 0, .041, bone, LOOK.matte, .002)
    .box(w * 2, h * 2, .012, 0, 0, .056, sky, LOOK.matte, 0)
  if (n === 4) {
    // The fair, seen from across the river.
    circle(.816, -.73, .132, .076, sun)
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, x = Math.sin(a), y = Math.cos(a)
      b.box(.016, .798, .007, -.73 + .402 * x, .132 + .402 * y, .097, water, LOOK.matte, 0, { rz: -a })
        .box(.125, .121, .008, -.73 + .801 * x, .11 + .801 * y, .116, hill, LOOK.matte, 0)
    }
    cut(water, .126, [-1.15, -h], [-.73, .269], [-.301, -h])
    cut(water, .139, [.109, -h], [.109, -.42], [.93, .427], [1.59, -.42], [1.59, -h])
    cut(sun, .151, [.53, -h], [.93, -.48], [1.321, -h])
    b.box(.021, .501, .012, .93, .517, .148, water, LOOK.matte, 0)
    cut(hill, .164, [.917, .773], [1.471, .649], [.917, .512])
  } else if (n === 5) {
    // Roses and leaves.
    for (const [x, y, r, c] of [[-.803, .143, .417, sun], [.873, .352, .269, hill], [.157, -.32, .369, water]] as const) {
      b.box(.034, y + h, .007, x, (y - h) / 2, .08, water, LOOK.matte, 0)
      cut(hill, .095, [x, -.941], [x - .525, -.694], [x - .545, -.419], [x - .163, -.625])
      for (let i = 0; i < 5; i++) {
        const a = i * 2 * Math.PI / 5
        circle(r * .823, x + r * Math.sin(a), y + r * Math.cos(a), .104 + i * .012, c)
      }
      circle(r * .594, x, y, .173, c === sun ? hill : sun)
    }
  } else {
    const left = n % 2 ? -1 : 1
    circle(.411, left * .948, .506, .074, sun)
    if (n === 1 || n === 3) {
      cut(hill, .085, [-w, -.388], [-w, -.072], [-.696, .317], [-.224, .009], [.661, .842], [w, -.137], [w, -.388])
      cut(bone, .096, [.304, .503], [.661, .842], [1.008, .503], [.723, .602], [.611, .507], [.553, .604])
    } else {
      for (let i = 0; i < 11; ++i) {
        const top = .144 + .273 * Math.sin(i * 4.19 + n)
        b.box(.302, top + .381, .009, (i - 5) * .302, (top - .381) / 2, .085, hill, LOOK.matte, 0)
        for (let j = 0; j < 3 && j * .102 < top + .156; ++j) {
          b.box(.157, .045, .007, (i - 5) * .302, top - .086 - j * .102, .097, sun, LOOK.matte, 0)
        }
      }
    }
    if (n === 0 || n === 7) {
      for (const side of [-1, 1]) {
        b.box(.093, 1.288, .012, side * .721, .142, .118, water, LOOK.matte, 0)
        cut(water, .128, [side * .719, .807], [0, .089], [0, .026], [side * .719, .671])
        cut(water, .128, [side * .719, .807], [side * w, -.129], [side * w, -.211], [side * .719, .671])
      }
      b.box(3.348, .08, .012, 0, -.173, .139, water, LOOK.matte, 0)
    }
    b.box(3.348, .699, .016, 0, -.718, .153, water, LOOK.matte, 0)
    for (let i = 0; i < 9; i++) b.box(.13 + .432 * Math.cos(i) ** 2, .034, .004, 1.12 * Math.cos(i * n + i + .12),
      -.44 - .061 * i, .164, i % 4 === 1 ? sun : hill, LOOK.matte, 0)
    if (n === 2 || n === 3) {
      const x = n === 2 ? -.513 : .43
      cut(hill, .169, [x - .65, -.42], [x + .617, -.42], [x + .379, -.648], [x - .521, -.648])
      cut(bone, .177, [x - .605, -.37], [x - .064, .684], [x - .064, -.294])
      cut(sun, .177, [x + .359, -.351], [x, .481], [x, -.367])
    }
  }
  b.box(.476, .246, .034, 1.598, -1.594, .016, bone, LOOK.matte, 0)
  for (let i = 0; i < 3; i++) b.box(.325 - i * .051, .021, .014, 1.57 - i * .0255, -1.539 - i * .051, .035, ink, LOOK.paint, 0)
}
