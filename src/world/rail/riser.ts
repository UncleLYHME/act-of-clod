import * as THREE from 'three'
import { TAU } from '../../core/math.ts'
import { Batch, fine } from '../../gfx/batch.ts'
import { LOOK } from '../../gfx/surface.ts'
import { TEETH, type Impulse } from './impulse.ts'

const RED = 0xdc282b, IRON = 0x24584e, BLACK = 0x242436
const BRASS = 0xe2a545, EDGE = 0xffd478, BRONZE = 0x936033, NICKEL = 0xe1e5db
const UP = { rx: Math.PI / 2 }
export const MID = .773, HEAD = 1.316, TAP = 1.118
export const NOZZLE = { z: .247, rise: .457 }
export const BLEED = { z: -.173, rise: .167 }

function stand() {
  const b = new Batch()
  b.spin([[0, .019], [.325, .019], [.325, .087], [.305, .114], [.211, .129], [.181, .146],
    [.166, .262], [.126, .301], [.095, .438], [.086, .746], [.12, .786], [.12, .854], [0, .854]],
  0, 0, 0, IRON, LOOK.gloss, 28)
  for (const y of [.156, .288, .429, .732, .81]) {
    const r = y < .2 ? .17 : y < .304 ? .147 : y < .75 ? .094 : .119
    b.ring(r, .013, 0, y, 0, BRASS, LOOK.metal, UP)
  }
  for (let i = 0; i < 8; ++i) {
    const a = i * TAU / 8
    b.cyl(.028, .028, .031, Math.sin(a) * .259, .129, Math.cos(a) * .259, BRONZE, LOOK.metal, 6)
    b.cyl(.012, .012, .321, Math.sin(a) * .086, .579, Math.cos(a) * .086, IRON, LOOK.gloss, 7)
  }
  b.cyl(.087, .084, .276, 0, .968, 0, BRASS, LOOK.metal, 12)
    .cyl(.11, .105, .089, 0, .914, 0, BLACK, LOOK.rubber, 18)
    .cyl(.111, .116, .061, 0, 1.024, 0, BRONZE, LOOK.metal, 8)
    .cyl(.11, .107, .024, 0, 1.19, 0, BRASS, LOOK.metal, 27)
    .cyl(.058, .068, .122, 0, 1.206, 0, NICKEL, LOOK.metal, 14)
  for (let i = 0; i < TEETH; ++i) {
    const a = TAU * i / TEETH
    b.box(.014, .028, .023, Math.sin(a) * .11, 1.19, Math.cos(a) * .11, EDGE, LOOK.metal, 0, { ry: a })
  }
  return b.mesh()
}

function valve() {
  const b = new Batch()
  b.ring(.236, .033, 0, 0, 0, RED, LOOK.gloss, UP, 32)
    .cyl(.102, .105, .072, 0, 0, 0, RED, LOOK.gloss, 18)
  for (let i = 0; i < 6; ++i) {
    const a = i * TAU / 6
    b.box(.05, .042, .178, .15 * Math.sin(a), 0, .15 * Math.cos(a), RED, LOOK.gloss, .01, { ry: a })
      .ball(.039, Math.sin(a) * .236, 0, Math.cos(a) * .236, RED, LOOK.gloss)
  }
  b.cyl(.037, .04, .09, 0, .034, .233, EDGE, LOOK.metal, 8)
  return b.mesh()
}

function head() {
  const b = new Batch()
  b.spin([[0, -.114], [.083, -.114], [.079, -.092], [.068, -.08], [.052, -.058],
    [.073, -.018], [.075, .038], [.048, .076], [.046, .102], [0, .102]], 0, 0, 0, BRASS, LOOK.metal)
  const pipe = (z: number, rise: number, r: number) => {
    const length = Math.abs(z) * Math.hypot(1, rise), face = { rx: Math.sign(z) * Math.atan2(1, rise) }
    b.cyl(r * .71, r, length, 0, Math.abs(z) * rise * .5, z * .5, BRASS, LOOK.metal, 14, face)
    for (const k of [.567, .872]) {
      b.cyl(r * .956, r * .993, r * .634, 0, k * Math.abs(z) * rise, k * z, k > .7 ? EDGE : BRONZE, LOOK.metal, 8, face)
    }
    b.cyl(r * .521, r * .522, .008, 0, Math.abs(z) * rise, z, BLACK, LOOK.matte, 11, face)
  }
  pipe(NOZZLE.z, NOZZLE.rise, .054)
  pipe(BLEED.z, BLEED.rise, .037)
  b.cyl(.021, .021, .201, 0, .174, 0, BRONZE, LOOK.metal, 11)
  for (let i = 0; i < 6; ++i) b.ring(.043, .009, 0, .127 + i * .018, 0, NICKEL, LOOK.metal, UP, 13)
  for (const e of [-1, 1]) {
    b.box(.023, .24, .029, e * .083, .135, 0, BRASS, LOOK.metal, 0, { rz: e * .18 })
  }
  b.box(.151, .027, .061, 0, .251, 0, EDGE, LOOK.metal, .008)
  return b.mesh()
}

function deflector() {
  const b = new Batch()
  b.cyl(.059, .061, .052, 0, .076, 0, BRONZE, LOOK.metal, 18)
  b.box(.048, .043, .274, 0, .143, -.118, BRASS, LOOK.metal, .009, { rx: .398 })
  b.cyl(.048, .047, .077, 0, .196, -.238, EDGE, LOOK.metal, 9, { rz: Math.PI / 2 })
  b.box(.028, .035, .198, -.064, .138, .078, BRASS, LOOK.metal, .003, { rx: -.527 })
  b.box(.028, .088, .171, -.064, .173, .234, BRASS, LOOK.metal, .009, { rx: -.219 })
  b.box(.093, .081, .062, -.018, .151, .312, EDGE, LOOK.metal, .014, { ry: .654, rx: .373 })
  return b.mesh()
}

/** Cast-iron pedestal with a horizontal wheel reachable from every path.
 * The arm is a separate pivot, driven by the jet and the return spring. */
export function riser() {
  const post = new THREE.Group()
  const wheel = valve(), barrel = head(), arm = deflector()
  post.userData.stir = 0
  wheel.position.y = TAP - MID
  barrel.position.y = HEAD - MID
  barrel.add(arm)
  fine(() => {
    const base = stand()
    base.position.y = -MID
    post.add(base, wheel, barrel)
  })
  return {
    post,
    pose(m: Impulse) {
      const lever = 2.27 * m.wheel
      if (wheel.rotation.y === lever && barrel.rotation.y === m.angle && arm.rotation.y === -m.arm) return
      wheel.rotation.y = lever
      barrel.rotation.y = m.angle
      arm.rotation.y = -m.arm
      post.userData.stir++
    },
  }
}
