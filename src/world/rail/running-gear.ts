import * as THREE from 'three'
import { prototype } from '../../gfx/batch.ts'
import { keepWithParent } from '../../gfx/pool.ts'
import { LOOK } from '../../gfx/surface.ts'
import { RAIL } from './line.ts'

export const IRON = 0x26303e, RIM = 0xb5bdb7, BRASS = 0xebaf47, LIVERY = 0xad1825, CREAM = 0xffedbd
export const across = { rz: -Math.PI / 2 }, forward = { rx: Math.PI / 2 }
const { rail, deck, gauge } = RAIL

/** In wheel coordinates the axle is X and the direction of travel is +Z.
 * The valve gear on the opposite side leads by a quarter turn. */
function wheel(side: number, r: number, linked: boolean) {
  return keepWithParent(prototype('rail-wheel-' + side + '-' + r, b => {
    const x = (d: number) => side * d
    const rim = r - .033
    b.ring(r - .021, .021, 0, 0, 0, RIM, LOOK.metal, { ry: Math.PI / 2, s: [1, 1, 1.56] }, 30)
      .ring(r + .002, .014, x(-.046), 0, 0, IRON, LOOK.metal, { ry: Math.PI / 2 }, 30)
      .ring(rim - .014, .022, 0, 0, 0, LIVERY, LOOK.gloss, { ry: Math.PI / 2 }, 26)
      .cyl(.058, .058, .114, 0, 0, 0, IRON, LOOK.metal, 10, across)
      .cyl(.041, .041, .032, x(.067), 0, 0, BRASS, LOOK.metal, 10, across)
    const n = linked ? 7 : 5
    for (let i = 0; i < n; ++i) {
      b.box(.043, rim * 2, .027, 0, 0, 0, linked ? LIVERY : IRON, LOOK.gloss, .004, { rx: Math.PI * i / n })
    }
    if (linked) {
      b.cyl(.044, .044, .138, x(.071), -.135, 0, BRASS, LOOK.metal, 12, across)
      b.box(.064, .178, .092, x(.036), -.082, 0, LIVERY, LOOK.gloss, .014)
      b.box(.055, .086, .234, 0, .207, 0, IRON, LOOK.metal, .023)
    }
  }))
}

export function runningGear(o: THREE.Group, engine: boolean) {
  const b = prototype(engine ? 'loco-chassis' : 'wagon-chassis', b => {
    const width = engine ? .664 : 1.594, length = engine ? 3.91 : 3.133
    b.box(width, .143, length, 0, -.075, 0, IRON, LOOK.metal, .014)
    for (const e of [-1, 1]) {
      b.box(.076, .133, length, e * width * .5, -.074, 0, LIVERY, LOOK.paint, .012)
      b.box(.079, .019, length + .001, e * width * .5, -.031, 0, BRASS, LOOK.metal, 0)
      b.box(.182, .094, .353, 0, -.166, (length / 2 + .091) * e, IRON, LOOK.metal, .014)
    }
    for (const z of engine ? [-1.074, -.28, .514, 1.074] : [-.867, .867]) {
      const r = engine && z < 1 ? .32 : .178, y = rail + r - deck
      b.cyl(.032, .032, gauge, 0, y, z, IRON, LOOK.metal, 9, across)
      for (const side of [-1, 1]) {
        b.box(.088, .214, .186, side * .301, y + .077, z, IRON, LOOK.metal, .021)
        if (engine) continue
        for (let j = 0; j < 3; j++) b.box(.064, .023, .731 - j * .149, side * .602, -.159 - j * .025, z, RIM, LOOK.metal, .003)
        b.box(.107, .137, .164, side * .599, y, z, IRON, LOOK.metal, .014)
        b.cyl(.044, .044, .153, side * .599, y, z, BRASS, LOOK.metal, 10, across)
      }
    }
    if (engine) for (const side of [-1, 1]) {
      const x = side * .59, y = rail + .32 - deck
      b.cyl(.134, .134, .416, x, y, 1.357, IRON, LOOK.metal, 14, forward)
      for (const e of [-1, 1]) b.cyl(.141, .141, .055, x, y, 1.357 + .193 * e, BRASS, LOOK.metal, 14, forward)
    }
  })
  o.add(b)
  const pairs = [-1, 1].map(side => {
    const tyres = (engine ? [-1.074, -.28, .514, 1.074] : [-.867, .867]).map(z => {
      const drive = engine && z < 1, r = drive ? .32 : .178
      const w = wheel(side, r, drive)
      w.position.set(side * gauge * .5, rail + r - deck, z)
      o.add(w)
      return { w, r }
    })
    const phase = side < 0 ? 0 : Math.PI / 2
    if (!engine) return { tyres, phase }
    const tie = prototype('coupling-rod', b => {
      b.box(.047, .052, 1.642, 0, 0, 0, RIM, LOOK.metal, .009)
      for (const z of [-.794, 0, .794]) b.cyl(.063, .063, .091, 0, 0, z, IRON, LOOK.metal, 12, across)
    })
    const rod = prototype('connecting-rod', b => {
      b.box(.041, .067, 1.125, 0, 0, .5625, RIM, LOOK.metal, .014)
      for (const z of [0, 1.125]) b.cyl(.05, .05, .062, 0, 0, z, BRASS, LOOK.metal, 10, across)
    })
    const piston = prototype('crosshead', b => {
      b.cyl(.033, .033, .548, 0, 0, .274, RIM, LOOK.metal, 10, forward)
      b.box(.086, .11, .12, 0, 0, 0, IRON, LOOK.metal, .013)
    })
    o.add(tie, rod, piston)
    return { tyres, phase, gear: { tie, rod, piston, side } }
  })
  function run(distance: number) {
    for (const { tyres, gear, phase } of pairs) {
      for (const { w, r } of tyres) w.rotation.x = distance / r + phase
      if (!gear) continue
      const { tie, rod, piston, side } = gear
      const angle = distance / .32 + phase, dy = -.135 * Math.cos(angle), z = -.28 - .135 * Math.sin(angle)
      const y = rail + .32 - deck
      tie.position.set(side * .529, y + dy, z)
      rod.position.set(side * .592, y + dy, z)
      rod.rotation.x = Math.asin(dy / 1.125)
      piston.position.set(side * .592, y, z + Math.sqrt(1.125 ** 2 - dy ** 2))
    }
    o.userData.stir++
  }
  run(0)
  return run
}
