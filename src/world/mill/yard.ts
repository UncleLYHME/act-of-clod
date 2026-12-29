import { makeRng } from '../../core/math.ts'
import { prototype } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { fence, shelter, type Shed } from '../streets/shelter.ts'
import { MILL } from './smock.ts'
import type { Yards } from '../streets/yards.ts'

const OAK = 0x834529, RUST = 0xb24d36, WOOD = 0xdc9c55, IRON = 0x413442
const COARSE = [0xffecc9, 0xcba563, 0xffdf9f] as const

function sacks(s: Site, x: number, z: number, ry: number): void {
  const bags = prototype('packed-grain', b => {
    for (const e of [-1, 1]) b.box(1.12, .116, .091, 0, -.444, .285 * e, OAK, LOOK.wood, 0)
    for (let j = -2; j <= 2; j++) b.box(.217, .086, .855, j * .248, -.361, 0, WOOD, LOOK.wood, .008)
    for (const e of [-1, 1]) {
      const u = e * .299
      b.spin([[.016, -.321], [.218, -.321], [.277, -.248], [.299, .041], [.268, .219], [.079, .391],
        [.094, .434], [.144, .535], [.114, .55], [.047, .422], [0, .404]], u, 0, 0, e < 0 ? 0xc09b6f : 0xe4c594, LOOK.matte, 15)
        .ring(.092, .027, u, .411, 0, OAK, LOOK.wood, { rx: Math.PI / 2 }, 12)
        .cyl(.299, .297, .116, u, .026, 0, RUST, LOOK.matte, 16)
        .box(.179, .151, .036, u, .037, .288, 0xffedca, LOOK.matte, .006)
      for (let i = -1; i <= 1; i++) b.box(.022, .107, .014, u + i * .039, .03, .31, OAK, LOOK.matte, 0, { rz: -.19 * i })
    }
  })
  s.add({ name: 'Grain sacks', nature: 'bolted', value: 145, cover: 'contents', object: bags, at: [x, .516, z], ry,
    mass: 14, grip: 14, bounce: .17, shapes: [{ kind: 'box', half: [.592, .466, .371] }],
    debris: { bit: 'puff', n: 13, color: COARSE },
    onKnock: t => {
      const at = t.body.translation()
      s.sound.play('chaff', { at })
      s.particles.burst('crumb', t.home.p, { n: 31, speed: 2.9, size: .071, life: 1.55, color: COARSE, push: { x: 0, y: 2.27, z: 0 } })
    } })
}

function grainBin(s: Site, x: number, z: number): void {
  const g = prototype('corn-bin', b => {
    for (const e of [-1, 1]) {
      for (const v of [-1, 1]) b.box(.143, 1.16, .143, e * .892, 0, v * .563, OAK, LOOK.wood, 0)
      for (let j = 0; j < 4; j++) {
        const h = -.301 + .225 * j
        b.box(1.883, .211, .089, 0, h, e * .561, WOOD, LOOK.wood, .009)
          .box(.087, .21, 1.159, e * .889, h, 0, WOOD, LOOK.wood, .009)
      }
      b.box(.084, .945, 1.27, e * .48, .036, 0, IRON, LOOK.metal, .006)
      for (const v of [-1, 1]) for (const h of [-.31, .39]) b.ball(.033, e * .48, h, v * .63, 0xffcb72, LOOK.metal)
    }
    b.box(1.684, .162, 1.025, 0, .293, 0, 0xc8822e, LOOK.straw, 0)
      .ball(.751, .031, .357, 0, 0xe2ac44, LOOK.straw, { s: [1, .364, .66] })
    const r = makeRng(147)
    for (let j = 0; j < 32; j++) {
      const x = r.range(-.759, .759), z = r.range(-.46, .46)
      b.gem(.046, 0, x, .37 + .257 * Math.sqrt(Math.max(0, 1 - (x / .751) ** 2 - (z / .493) ** 2)), z, r.pick(COARSE), LOOK.matte)
    }
  })
  s.add({ name: 'Wheat bin', nature: 'bolted', value: 235, cover: 'contents', object: g, at: [x, .592, z],
    mass: 42, grip: 75, shapes: [{ kind: 'box', half: [.953, .582, .604] }],
    debris: { bit: 'crumb', n: 49, color: COARSE }, onKnock: t => s.sound.play('clatter', { at: t.body.translation() }) })
}

export const GRAIN: Shed = { x: -64.85, z: -134.75, yaw: 0, span: 8.77, depth: 4.52, paint: OAK, roof: RUST,
  name: 'Grain exchange', board: 'GRAIN EXCHANGE' }

export function millYard(s: Site, y: Yards): void {
  y.flags(MILL.x, MILL.z, 12, 12, 0xbc9a7d)
  y.walk(false, MILL.x, -140.46, -135)
  y.walk(false, MILL.x, -123, -115.82)
  y.walk(true, MILL.z, -73.46, -59)
  y.walk(true, MILL.z, -47, -34.11)
  y.walk(true, -114.4, -73.46, -34.11)
  const r = makeRng(432)
  for (const [x, z] of [[-56.95, -137.31], [-49.23, -137.23], [-37.33, -120.67], [-56.97, -119.1], [-71.14, -107.3]] as const) {
    s.trees.park(x, z, r, 'poplar')
  }
  y.flags(-64.85, -134.54, 10.84, 8.24, 0xb59c82, LOOK.setts)
  shelter(s, GRAIN)
  grainBin(s, -67.778, -135.498)
  grainBin(s, -65.478, -135.498)
  sacks(s, -62.382, -135.711, -.18)
  sacks(s, -61.684, -134.062, -.686)
  sacks(s, -61.776, -131.669, -.11)
  sacks(s, -50.612, -126.714, -2.34)
  sacks(s, -55.632, -126.982, 2.238)
  for (const x of [-70.22, -66.57, -62.92]) y.wheat(x, -121.93, 10, 8.361)
  for (const x of [-44.45, -40.58, -36.71]) y.wheat(x, -135.44, 10, 6.7)
  for (const e of [-1, 1]) {
    fence(s, -66.51, -121.896 + e * 4.975, 10.996)
    fence(s, -40.66, -135.57 + e * 4.14, 11.046)
  }
  fence(s, -72.409, -121.84, 9.783, Math.PI / 2)
  fence(s, -34.785, -135.53, 8.211, -Math.PI / 2)
}
