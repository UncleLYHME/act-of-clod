import * as THREE from 'three'
import { makeRng, TAU } from '../../core/math.ts'
import { Batch, fine } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { bedding, flower, leaf } from '../bedding.ts'

const TICK = TAU / 12, STONE = 0xb5a184, GREEN = 0x46672a
const GOLD = 0xffda52, LIME = 0xb7d138, CREAM = 0xfff6cd
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']

/** One twelfth of a parterre. Burgundy alternanthera around the edge,
 * dots of white in the dark green, yellow edging on the minute track. */
function border() {
  return bedding(327, (b, r, detail) => {
    for (const [distance, count, diameter, tint] of [
      [1.302, 4, .268, 0xcac5dc], [1.78, 6, .193, CREAM], [2.179, 7, .222, 0xff8b4a], [2.58, 8, .216, CREAM],
      [2.925, 12, .141, LIME], [3.482, 14, .144, GOLD], [4.82, 16, .149, LIME],
      [5.085, 14, .251, 0xa01739], [5.346, 14, .248, 0xc32641],
    ] as const) {
      const lift = distance < 4 ? .106 : distance < 5 ? .047 : 0
      const dark = distance > 5, rim = tint === LIME || tint === GOLD
      const band = new THREE.RingGeometry(distance - diameter * .67, distance + diameter * .67, 6, 1,
        Math.PI / 2 - TICK / 2, TICK)
      b.put(band, dark ? 0x631932 : rim ? 0x73852f : GREEN, LOOK.grass, 0, dark ? .212 : .207 + lift, 0, { rx: -Math.PI / 2 })
      for (let i = 0; i < count; ++i) {
        const a = TICK * ((i + r.range(.31, .69)) / count - .5)
        const radius = distance + r.range(-.029, .029)
        const x = radius * Math.sin(a), z = -radius * Math.cos(a)
        const d = diameter * r.range(.555, .674), yaw = r.range(-Math.PI, Math.PI)
        const color = dark ? r.pick([tint, tint, 0xe8204c, 0xdc2821, 0xfa7266]) : rim ? r.pick([tint, GOLD, LIME]) : tint
        if (detail === 2 || (detail && dark)) {
          const green = dark ? (i % 2 ? 0x71233a : 0x95323b) : i % 2 ? 0x658431 : 0x578124
          leaf(b, x + d * .543, dark ? .249 : .206 + lift, z - d * .41, d * 1.41, yaw, green)
          if (!rim) leaf(b, x - d * .57, dark ? .257 : .19 + lift, z, d * 1.34, yaw + 1, dark ? 0x743744 : 0x8a9f4a)
        }
        flower(b, detail, x, (dark ? .331 : .232 + lift) + .016 * Math.cos(yaw), z, d, yaw, color, rim ? 0 : 0xffc42a)
      }
    }
    for (let i = -2; i <= 2; ++i) {
      b.at(0, 0, 0, i * TICK / 5, () => {
        b.box(i ? .082 : .161, .051, i ? .198 : .354, 0, .325, -3.21, i ? CREAM : GOLD, LOOK.matte, 0)
      })
    }
  })
}

/** Each stroke is a ridge of flowers. Keep the body of the numeral
 * underneath, so it can still be read from a passing train. */
function numbers(b: Batch, hour: number, detail: number): void {
  const chars = ROMAN[hour]!, width = (c: string) => c === 'I' ? .269 : .642
  const r = makeRng(791 + hour)
  let at = -[...chars].reduce((n, c) => n + width(c), 0) / 2
  for (const c of chars) {
    const x = at + width(c) / 2
    for (const e of c === 'I' ? [0] : [-1, 1]) {
      const offset = c === 'V' ? e * .138 : 0
      const a = (c === 'V' ? .339 : .551) * -e
      const d = .821 / Math.cos(a)
      b.box(.136, .039, d, x + offset, .257, -4.143, detail ? 0xe3ae3b : GOLD, LOOK.matte, 0, { ry: a })
      for (let j = -3; j <= 3; ++j) {
        if (c === 'X' && e === 1 && j === 0) continue
        const l = d * j / 7
        flower(b, detail, x + offset + l * Math.sin(a), .292, -4.143 + l * Math.cos(a),
          .104, r.range(-3, 3), r.pick([CREAM, 0xfff592, 0xffea6e]), 0)
      }
    }
    at += width(c)
  }
}

const RADIUS = 5.815, BED = .22

/** A low bevel all the way round so the kerb can be climbed from
 * anywhere, including the oblique approach from the crossing. */
export function footing() {
  const points: THREE.Vector3[] = []
  for (let j = 0; j < 72; j++) {
    const a = TAU * j / 72
    for (const [r, h] of [[RADIUS, -.008], [5.501, BED], [3.61, .326]] as const) {
      points.push(new THREE.Vector3(r * Math.sin(a), h, r * Math.cos(a)))
    }
  }
  return { kind: 'hull', points } as const
}

export function clockFace(): THREE.Group {
  const o = new THREE.Group()
  const b = new Batch(), section = border()
  fine(() => {
    b.cyl(5.54, 5.56, .177, 0, .0885, 0, 0x533729, LOOK.asphalt, 96)
    b.spin([[5, .166], [4.947, .236], [3.67, .236]], 0, 0, 0, GREEN, LOOK.grass, 96)
    b.spin([[3.784, .231], [3.662, .279], [0, .279]], 0, 0, 0, GREEN, LOOK.grass, 96)
    b.spin([[3.54, .297], [2.846, .297]], 0, 0, 0, 0x334734, LOOK.grass, 96)
    b.spin([[1.574, .293], [1.065, .293]], 0, 0, 0, 0x6c3751, LOOK.grass, 64)
    b.spin([[RADIUS, -.021], [RADIUS, .006], [5.579, .21], [5.486, .21], [5.462, .146]], 0, 0, 0, STONE, LOOK.plaster, 96)
    b.spin([[7.38, .009], [5.79, .009]], 0, 0, 0, 0xe2c596, LOOK.asphalt, 96)
    b.spin([[7.51, .017], [7.35, .017]], 0, 0, 0, STONE, LOOK.plaster, 96)
    b.box(1.802, .021, 5.54, 0, .011, 9.946, 0xe2c596, LOOK.asphalt, 0)
    for (let j = 0; j < 72; j++) {
      b.box(.028, .009, .09, 5.531 * Math.sin(j * TICK / 6), .209, 5.531 * Math.cos(j * TICK / 6),
        0x867265, LOOK.matte, 0, { ry: j * TICK / 6 })
    }
  })
  for (let i = 0; i < 12; i++) {
    const wedge = section.clone()
    wedge.rotation.y = -TICK * i
    o.add(wedge)
    if (!(i % 3)) {
      const quarter = bedding(i, (v, _r, detail) => {
        for (let j = i; j < i + 3; j++) v.at(0, 0, 0, -TICK * j, () => numbers(v, j, detail))
      })
      o.add(quarter)
    }
  }
  o.add(b.mesh(false))
  return o
}
