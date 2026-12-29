import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { letter } from '../plates.ts'
import type { Rounds } from '../streets/rounds.ts'
import { shelter } from '../streets/shelter.ts'
import type { Yards } from '../streets/yards.ts'
import type { AirMail } from './round.ts'
import { DEPOT, GOLD, NAVY, PAPER, POST, wing } from './van.ts'

const WEST = -Math.PI / 2, EAST = -WEST, OAK = 0x9d5437, TAPE = 0xe8b967
const x = 102.93, z = DEPOT.z

function parcel(s: Site, x: number, z: number, ry: number, level = 0): void {
  const object = prototype('parcel-' + level % 2, b => {
    b.box(.606, .441, .478, 0, 0, 0, level % 2 ? 0xb67d45 : 0xcd9b65, LOOK.matte, .014)
      .box(.087, .446, .484, .012, 0, 0, TAPE, LOOK.paint, 0)
      .box(.61, .449, .061, 0, -.002, 0, OAK, LOOK.paint, 0)
      .box(.205, .127, .009, -.149, .083, .244, PAPER, LOOK.matte, 0)
    for (let i = 0; i < 3; i++) b.box(.139 - .032 * i, .009, .007, -.149, .109 - i * .033, .251, NAVY, LOOK.matte, 0)
    for (const e of [-1, 1]) {
      b.box(.018, .09, .009, .167 + .046 * e, .043, .242, POST, LOOK.paint, 0)
      for (const k of [-1, 1]) b.box(.016, .056, .009, .167 + .046 * e + .012 * k, .081, .242, POST, LOOK.paint, 0, { rz: k * .61 })
    }
  })
  s.add({ name: 'Parcel, fragile', cover: 'contents', value: 125, nature: 'loose',
    at: [x, .235 + .452 * level, z], ry, object, mass: 3.8, bounce: .18, friction: .79,
    shapes: [{ kind: 'box', half: [.304, .222, .242] }],
    debris: { bit: 'paper', color: [PAPER, TAPE, 0xd8c093], n: 7 },
    onKnock: t => s.sound.play('clink', { at: t.body.translation(), k: .61 }) })
}

function desk(s: Site): void {
  const object = prototype('post-counter', b => {
    b.box(3.82, .958, .694, 0, -.062, 0, POST, LOOK.paint, .042)
      .box(3.97, .119, .804, 0, .466, 0, OAK, LOOK.wood, .016)
    for (const y of [-.429, .32]) b.box(3.829, .047, .733, 0, y, 0, GOLD, LOOK.paint, .008)
    wing(b, -.742, -.091, .362, 1.71)
    Array.from('POST').forEach((ch, i) => b.put(letter(ch), PAPER, LOOK.paint,
      -.032 + i * .376, -.077, .362, { s: .032 }))
    // A stack of correspondence, a spool of twine and the rubber stamp.
    for (let i = 0; i < 5; i++) b.box(.37, .033, .264, .863, .545 + i * .033, .092,
      i % 3 ? PAPER : 0xefceb5, LOOK.matte, 0, { ry: .35 * Math.cos(i * 8) })
    b.cyl(.086, .1, .18, 1.37, .616, .184, TAPE, LOOK.wood, 10)
      .box(.193, .057, .135, -.186, .557, .062, NAVY, LOOK.rubber, .013)
      .cyl(.027, .053, .114, -.186, .623, .062, GOLD, LOOK.metal, 10)
      .ball(.054, -.186, .702, .062, POST, LOOK.paint)
  })
  s.add({ name: 'Lost post', cover: 'contents', nature: 'bolted', at: [x, .564, z], ry: WEST, object,
    value: 370, mass: 37, grip: 86, shapes: [{ kind: 'box', half: [1.946, .542, .372] }],
    onSmack: (_, { at }) => {
      s.sound.play('stamp', { at, k: .68 })
      s.particles.burst('paper', at.clone().setY(1.222), { n: 9, speed: 2.24, size: .138, life: 2, color: [PAPER, 0xddc6a3, 0xdeedf1] })
    } })
}

export function depot(s: Site, y: Yards): void {
  // The painted bay lines leave a door's width either side of the van.
  const b = s.scenery
  y.flags(90.78, z, 4.475, 9.62, 0x746e6e, LOOK.asphalt)
  for (const e of [-1, 1]) {
    b.box(3.163, .014, .118, 90.22, .023, z + 3.69 * e, GOLD, LOOK.matte, 0)
    b.box(.109, .013, 7.37, 90.22 + e * 1.546, .024, z, GOLD, LOOK.matte, 0)
    b.box(.164, .024, .963, 89.026 + e * .353, .022, z - 3.409 - e * .143, PAPER, LOOK.matte, 0, { ry: -.363 - e * .831 })
  }
  y.flags(103.09, -91.418, 13.91, 7.137, 0xbc8d70, LOOK.setts)
  shelter(s, { x, z, span: 6.13, depth: 4.49, yaw: WEST, name: 'Parcel shed', board: 'AIR MAIL  ·  COLLECTIONS', paint: POST, roof: 0x525165 })
  desk(s)
  for (let n = 0; n < 3; n++) {
    parcel(s, 101.45, -89.34, WEST + .048 * n, n)
    parcel(s, 103.72, -94.01 + .604 * n, WEST - n * .11)
  }
  parcel(s, 100.64, -89.43, -.218)
  parcel(s, 100.52, -90.16, -1.86)
  for (let j = 0; j <= 2; j++) {
    parcel(s, 96.94, -94.29, EAST - .094 * j, j)
    if (j < 2) parcel(s, 97.62, -94.18, EAST + .081 * j, j)
  }
}

export const underDepot = (x0: number, z0: number, h: number): boolean =>
  Math.abs(z0 - z) < 3.44 && Math.abs(x0 - x) < 2.92 && h < 4.318 - Math.abs(x0 - x) * .47

export function staff(s: Site, crew: Rounds, mail: AirMail): void {
  crew.add(s, { name: 'Postmaster', dress: { hat: 'glasses', garment: 'tie', coat: 0x53788f, build: 5, prop: 'paper' },
    stops: [[103.87, -91.4, WEST, 'read']], welcome: 'present', working: () => mail.firing && mail.current === mail.boxes[0] ? 'gawp' : undefined })
  crew.add(s, { name: 'Post runner', dress: { hat: 'cap', coat: 0x364872, garment: 'hivis', build: 4 },
    stops: [[102.1, -92.75, EAST, 'peer', 2.76, 'sack'], [100.01, -92.83], [98.51, -92.81],
      [97.36, -93.14, Math.PI, 'peer', 3.17, 'none'], [98.36, -92.718], [99.96, -92.61]], speed: 1.46 })
}
