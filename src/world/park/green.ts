import * as THREE from 'three'
import { makeRng } from '../../core/math.ts'
import { Batch, prototype } from '../../gfx/batch.ts'
import { sign } from '../../gfx/signs.ts'
import { LOOK } from '../../gfx/surface.ts'
import type { Site } from '../context.ts'
import { spindleX, spindleY } from '../handles.ts'
import { planter } from '../planter.ts'
import { bench, bin } from '../props.ts'
import { lamp } from '../streetlight.ts'
import { duck, NAVY, RED, SEA, SUN } from './teeter.ts'

const LANE = -61.42, NORTH = 73.07, SOUTH = 100.21, WEST = -74.18, EAST = -46.648
const { PI, ceil, hypot, atan2 } = Math
const HALF = .68, RISE = .977, POST = HALF + .159
const horizontal = { rx: PI / 2 }

/** A two-sided handle and a brass escutcheon centred on the same
 * spindle as every other door. Keep the hinge clear of the post. */
function gate(s: Site, z: number, front: boolean) {
  const ry = front ? 0 : PI, g = new THREE.Group(), b = new Batch()
  for (const e of [-1, 1]) {
    const post = e * POST
    b.cyl(.085, .097, 2.821, post, 1.39, 0, SEA, LOOK.gloss, 10)
    b.cyl(.142, .17, .182, post, .083, 0, NAVY, LOOK.metal, 10)
    for (const y of [.219, 1.189, 2.148, 2.274])
      b.cyl(.108, .111, .048, post, y, 0, SUN, LOOK.metal, 12)
    b.box(.092, .164, .099, -HALF - .053, .441 + (1 + e) * .7, 0, NAVY, LOOK.metal, .012)
    b.cyl(.049, .049, .185, -HALF - .005, .441 + (1 + e) * .7, 0, SUN, LOOK.metal, 8)
    const face = sign(['DUCK & COVER'], 3.584, .568, { ink: '#fff2c7', bg: '#103b53', backlit: true, res: 126 })
    face.position.set(0, 2.731, e * .138)
    if (e < 0) face.rotation.y = PI
    g.add(face)
  }
  b.box(3.93, .811, .218, 0, 2.73, 0, SEA, LOOK.gloss, .091)
  b.box(3.791, .708, .245, 0, 2.73, 0, SUN, LOOK.metal, .08)
  b.box(3.72, .646, .27, 0, 2.73, 0, NAVY, LOOK.paint, .07)
  const crest = duck()
  crest.scale.setScalar(1.842)
  crest.position.y = 3.525
  crest.rotation.y = 1.16
  g.add(crest, b.mesh())
  // A small, flat contact surface keeps the outside foot planted during
  // the return step. The collider for the grass spans the whole town.
  s.yards.paving(LANE, z, 2.024, 3.55)
  s.add({ name: 'Gate paving', nature: 'fixed', value: 0, cover: 'building', at: [LANE, 0, z],
    shapes: [{ kind: 'box', half: [1.012, .054, 1.775], at: [0, -.042, 0] }],
    object: prototype('gateTiles', b => {
      for (let i = -1; i <= 1; ++i) for (let j = -2; j <= 2; ++j)
        b.box(.672, .083, .707, i * .675, -.029, j * .71, (i + j) % 2 ? 0xd8bc92 : 0xd7b387, LOOK.paving, .012)
    }) })
  // The sprung mascot nods when someone taps either the latch or a post.
  let age = 1
  g.userData.stir = 0
  const crestAt = new THREE.Vector3(LANE, crest.position.y, z)
  const chirp = () => {
    age = 0
    s.sound.play('quack', { at: crestAt, k: .78 })
  }
  const rock = (h: number) => {
    if (age === 1) return
    age = Math.min(1, age + h)
    const pulse = Math.sin(age * 21) * (1 - age) ** 2
    crest.rotation.z = -.473 * pulse
    crest.position.y = 3.525 + .117 * Math.abs(pulse)
    g.userData.stir++
  }
  s.add({ name: 'Duck & Cover', nature: 'fixed', value: 330, cover: 'street',
    at: [LANE, 0, z], ry, object: g,
    shapes: [
      ...[-1, 1].map(e => ({ kind: 'post', r: .099, h: 2.347, at: [e * POST, 1.17, 0] } as const)),
      { kind: 'box', half: [1.951, .406, .131], at: [0, 2.73, 0] },
      { kind: 'ball', r: .389, at: [0, 3.536, 0] },
    ], onSmack: chirp })
  const leaf = s.add({ name: 'Playground gate', nature: 'bolted', mass: 21, grip: 57, value: 185, cover: 'street',
    at: [LANE, 1.143, z], ry, inward: true, tally: { what: 'doors', id: front ? -8 : -9 },
    shapes: [{ kind: 'box', half: [HALF, RISE, .05] }],
    debris: { bit: 'crumb', color: [SEA, NAVY, SUN] },
    onSmack: chirp, onKnock: t => s.sound.play('clatter', { at: t.body.translation() }),
    object: prototype('playgate', b => {
      b.box(.219, .381, .115, .505, spindleY(false), 0, SEA, LOOK.paint, .017)
      for (const e of [-1, 1]) {
        b.box(.083, RISE * 2, .091, (HALF - .047) * e, 0, 0, NAVY, LOOK.gloss, .022)
        b.box(2 * HALF - .026, .084, .092, 0, (RISE - .047) * e, 0, SEA, LOOK.gloss, .021)
        b.box(2 * HALF - .179, .064, .066, 0, .326 * e, 0, SEA, LOOK.gloss, .016)
        b.cyl(.075, .075, .021, spindleX(HALF), spindleY(false), .066 * e, SUN, LOOK.metal, 12, horizontal)
      }
      for (let j = -3; j <= 3; j++) {
        const x = j * .161
        b.cyl(.018, .021, RISE * 2 - .13, x, 0, 0, NAVY, LOOK.metal, 7)
        b.ball(.057, x, .636, 0, j % 2 ? RED : SUN, LOOK.gloss)
      }
      b.cyl(.293, .293, .088, -.07, 0, 0, SUN, LOOK.gloss, 24, horizontal)
      b.cyl(.249, .249, .095, -.07, 0, 0, NAVY, LOOK.paint, 24, horizontal)
      // Enamel duck badge, raised on both faces.
      b.ball(.137, -.08, -.061, 0, SUN, LOOK.gloss, { s: [1.21, .656, .523] })
      b.ball(.091, -.029, .057, 0, SUN, LOOK.gloss, { s: [1, 1, .75] })
      b.ball(.063, .065, .041, 0, RED, LOOK.gloss, { s: [1.156, .47, 1.02] })
      for (const e of [-1, 1]) b.ball(.019, -.011, .079, e * .066, NAVY, LOOK.paint)
    }) })
  return { leaf, rock }
}

/** Old loop-top ironwork in separately breakable runs. Leave openings
 * to the two side streets and follow the curve of the south-west kerb. */
function railing(s: Site, x: number, z: number, x1: number, z1: number) {
  const length = hypot(x1 - x, z1 - z), n = ceil(length / 3.614)
  const ry = atan2(z - z1, x1 - x), w = length / n - .057
  for (let j = 0; j < n; ++j) {
    const t = (j + .5) / n
    s.add({ name: 'Park railings', nature: 'bolted', grip: 124, mass: 42, value: 124, cover: 'street',
      at: [x + t * (x1 - x), .57, z + t * (z1 - z)], ry,
      shapes: [{ kind: 'box', half: [w / 2, .52, .054] }],
      onSmack: (_, hit) => s.sound.play('clatter', { at: hit.at, k: .54 }),
      onKnock: t => s.sound.play('clatter', { at: t.body.translation() }),
      object: prototype('parkRail' + w, b => {
        for (const e of [-1, 1]) {
          const end = (w / 2 - .034) * e
          b.box(w, .044, .066, 0, e * .34 - .101, 0, NAVY, LOOK.gloss, 0)
          b.box(.074, 1.12, .087, end, -.025, 0, SEA, LOOK.gloss, .009)
          b.cyl(.076, .072, .051, end, .508, 0, SUN, LOOK.metal, 7)
          b.cyl(.064, .092, .117, end, -.523, 0, NAVY, LOOK.metal, 8)
        }
        const count = Math.round((w - .14) / .335), span = (w - .14) / count
        const r = span * .33, bend = new THREE.TorusGeometry(r, .018, 5, 8, PI)
        for (let i = 0; i < count; i++) {
          const at = (i + .5 - count / 2) * span
          b.put(bend, SEA, LOOK.gloss, at, .362, 0)
          for (const e of [-1, 1]) b.cyl(.018, .018, .813, at + r * e, -.044, 0, SEA, LOOK.gloss, 5)
        }
      }) })
  }
}

function pavement(s: Site) {
  const b = s.scenery, p = .773
  const path = (x0: number, x1: number, z0: number, z1: number) => {
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2
    const cross = x1 - x0 > z1 - z0
    s.yards.paving(x, z, x1 - x0, z1 - z0)
    b.box(x1 - x0, .05, z1 - z0, x, -.0265, z, 0xd1ad77, LOOK.asphalt, 0)
    for (const e of [-1, 1]) {
      if (cross) b.box(x1 - x0, .051, .077, x, -.021, z + p * e, 0xa67b58, LOOK.matte, 0)
      else b.box(.077, .051, z1 - z0, x + p * e, -.021, z, 0xa67b58, LOOK.matte, 0)
    }
  }
  for (const z of [75.81, 96.04]) path(-69.44, -48.328, z - p, z + p)
  path(LANE - p, LANE + p, 70.395, 75.81 - p)
  path(LANE - p, LANE + p, 75.81 + p, 96.04 - p)
  path(LANE - p, LANE + p, 96.04 + p, 103.31)
  path(-76.315, -73.041, 86.4 - p, 86.4 + p)
  path(-50.033, -44.444, 86.4 - p, 86.4 + p)
}

export function green(s: Site) {
  pavement(s)
  const r = makeRng(7617)
  for (const z of [NORTH, SOUTH]) {
    railing(s, LANE + POST + .147, z, EAST, z)
    railing(s, LANE - POST - .147, z, z === NORTH ? WEST : -66.3, z)
  }
  for (const x of [WEST, EAST]) {
    railing(s, x, NORTH, x, 84.74)
    railing(s, x, 88.06, x, x === WEST ? 93.256 : SOUTH)
  }
  railing(s, WEST, 93.256, -66.3, SOUTH)
  for (const [x, z, size] of [[-72.168, 76.673, 1.6], [-48.037, 78.74, 1.4],
    [-47.779, 92.67, 1.4], [-52.36, 99.104, 1.4], [-65.63, 99.104, 1.4]] as const)
    s.trees.park(x, z, r, 'shade', size)
  for (const [x, z] of [[-63.711, 78.071], [-51.654, 74.668], [-49.281, 89.165], [-57.562, 98.512], [-73.014, 91.931]] as const)
    lamp(s, [x, z], 0)
  for (const [x, z, a] of [[-68.989, 78.66, 0], [-52.658, 77.202, 0], [-48.124, 83.63, -PI / 2],
    [-48.167, 89.848, -PI / 2], [-55.372, 97.48, PI], [-64.584, 94.246, PI]] as const)
    bench(s, [x, z, a])
  for (const [x, z] of [[-70.772, 78.694], [-50.758, 77.27], [-48.22, 81.395], [-66.437, 94.216]] as const)
    bin(s, [x, z])
  // Keep the high view of the moving roundabout clear on narrow screens.
  planter(s, -67.201, 78.683, 0)
  for (const z of [74.214, 98.93]) for (const e of [-1, 1])
    planter(s, LANE + 1.937 * e, z, r.int(0, 2))
  return [gate(s, SOUTH, true), gate(s, NORTH, false)]
}
