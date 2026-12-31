import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import type { Batch } from '../../gfx/batch.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'

type V3 = readonly [number, number, number]

const BRASS = 0xd9a441
const BRASS_LIGHT = 0xf1c66b
const BRASS_AGED = 0x9b7838
const PATINA = 0x4d8b77
const PATINA_LOOK: Look = [0.56, 0.42, 0, 0]

const ORANGE = 0xf36b1f
const ORANGE_LIGHT = 0xff8b2a
const ORANGE_PALE = 0xffb24a
const ORANGE_DEEP = 0xc74715
const BEAK = 0xffc43a
const BEAK_DEEP = 0xe9851e
const EYE_WHITE = 0xfff3d6
const INK = 0x202129

const GLOBE_DEEP = 0x164f58
const CREAM = 0xf7d88f
const CORAL = 0xe86a3a
const TEAL = 0x3e9c9a
const GOLD = 0xffc857
const WAVE_COLORS = [0xf0544c, 0xff8a3d, 0xffc83d, 0x57c7a4, 0x2da3b5, 0x4778d1, 0x8c6bd0] as const
const ORRERY_Y = 1.28

const vector = (p: V3) => new Vector3(...p)

function limb(b: Batch, p0: V3, p1: V3, r0: number, r1: number, color: number, look: Look, seg: number) {
  const d = vector(p1).sub(vector(p0))
  const e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize()))
  b.cyl(r1, r0, d.length(), ...vector(p0).addScaledVector(d, .5).toArray(), color, look, seg, { rx: e.x, ry: e.y, rz: e.z })
}

/** 01: Cascaded curling enamel ribbon on a brass stem. */
function ribbon(b: Batch): void {
  b.cyl(0.31, 0.34, 0.06, 0, 0.03, 0, BRASS, LOOK.metal, 20)
  b.cyl(0.22, 0.27, 0.05, 0, 0.085, 0, BRASS_AGED, LOOK.metal, 16)
  b.cyl(0.075, 0.10, 0.10, 0, 0.16, 0, BRASS_LIGHT, LOOK.metal, 14)
  b.pipe(
    [[0, 0.08, 0], [0.025, 0.40, 0], [-0.018, 0.78, 0], [0.022, 1.16, 0], [-0.012, 1.48, 0], [0, 1.66, 0]],
    0.045, BRASS, LOOK.metal, 16,
  )
  b.ball(0.055, 0, 1.70, 0, BRASS_LIGHT, LOOK.metal)

  const path = (t: number): V3 => {
    const angle = t * Math.PI * 2 * 1.32 + 0.55
    const swell = 0.5 + 0.5 * Math.sin(t * Math.PI * 3.1 + 0.15)
    const radius = 0.26 + 0.38 * swell
    const y = 1.57 - 1.08 * t + 0.04 * Math.sin(t * Math.PI * 4.0)
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius]
  }

  for (const t of [0.10, 0.40, 0.72]) {
    const p = path(t)
    limb(b, [0, p[1], 0], p, 0.016, 0.016, BRASS_LIGHT, LOOK.metal, 8)
  }

  const count = 30
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    const p = path(t)
    const from = vector(path(i / count)), to = vector(path((i + 1) / count))
    const tangent = to.clone().sub(from).normalize()
    const radial = new Vector3(p[0], 0, p[2]).normalize()
    const twist = 1.05 + .78 * Math.sin(t * 3.3 * Math.PI + .4)
    const normal = radial.multiplyScalar(Math.cos(twist)).setY(Math.sin(twist))
    const widthAxis = new Vector3().crossVectors(tangent, normal).normalize()
    normal.crossVectors(widthAxis, tangent)
    const rotation = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(widthAxis, tangent, normal))
    const width = .16 + .065 * (.5 + .5 * Math.sin(t * 5 * Math.PI + .8))
    const color = WAVE_COLORS[Math.floor(i / 2) % WAVE_COLORS.length]!
    b.box(width, from.distanceTo(to) + .025, .028, ...from.lerp(to, .5).toArray(), color, LOOK.enamel, .006,
      { rx: rotation.x, ry: rotation.y, rz: rotation.z })
  }
}

/** 02: Big orange seabird poised on one leg with spread wings and extended neck. */
function seabird(b: Batch): void {
  // Brass mounting foot and ankle socket.
  b.cyl(0.30, 0.34, 0.06, 0, 0.03, 0, BRASS, LOOK.metal, 20)
  b.cyl(0.21, 0.25, 0.05, 0, 0.085, 0, BRASS_AGED, LOOK.metal, 16)
  b.cyl(0.085, 0.11, 0.09, 0, 0.145, 0, BRASS_LIGHT, LOOK.metal, 14)

  // Three orange toes resting on the brass foot.
  b.box(0.055, 0.045, 0.22, 0, 0.1325, 0.15, ORANGE_DEEP, LOOK.enamel, 0.012)
  b.box(0.055, 0.045, 0.20, -0.048, 0.1325, 0.13, ORANGE_DEEP, LOOK.enamel, 0.012, { ry: -0.34 })
  b.box(0.055, 0.045, 0.20, 0.048, 0.1325, 0.13, ORANGE_DEEP, LOOK.enamel, 0.012, { ry: 0.34 })

  // Single standing leg, knee, and feathered thigh.
  b.cyl(0.046, 0.058, 0.64, 0, 0.47, 0, ORANGE_DEEP, LOOK.enamel, 12)
  b.ball(0.055, 0, 0.57, 0.008, ORANGE_DEEP, LOOK.enamel)
  b.ball(0.10, 0, 0.82, 0, ORANGE, LOOK.enamel, { s: [0.9, 1.2, 0.9] })

  // Tucked second leg.
  limb(b, [0.05, 0.84, 0.03], [0.20, 0.74, 0.13], 0.046, 0.038, ORANGE_DEEP, LOOK.enamel, 10)
  limb(b, [0.20, 0.74, 0.13], [0.11, 0.66, 0.02], 0.036, 0.030, ORANGE_DEEP, LOOK.enamel, 10)
  b.ball(0.042, 0.11, 0.66, 0.02, ORANGE_DEEP, LOOK.enamel)

  // Rounded body and pale breast.
  b.ball(0.30, 0, 1.04, -0.03, ORANGE, LOOK.enamel, { s: [0.9, 1.35, 1.25] })
  b.ball(0.20, 0, 1.00, 0.205, ORANGE_PALE, LOOK.enamel, { s: [0.92, 1.25, 0.75] })

  // Three tail feathers.
  b.box(0.18, 0.055, 0.36, 0, 1.02, -0.50, ORANGE_DEEP, LOOK.enamel, 0.02, { rx: -0.22 })
  b.box(0.12, 0.05, 0.30, 0.14, 1.03, -0.44, ORANGE_DEEP, LOOK.enamel, 0.018, { rx: -0.18, ry: -0.30 })
  b.box(0.12, 0.05, 0.30, -0.14, 1.03, -0.44, ORANGE_DEEP, LOOK.enamel, 0.018, { rx: -0.18, ry: 0.30 })

  // Extended neck, head, swept crest.
  limb(b, [0, 1.30, 0.10], [0, 1.48, 0.25], 0.12, 0.09, ORANGE, LOOK.enamel, 14)
  limb(b, [0, 1.46, 0.23], [0, 1.62, 0.36], 0.092, 0.075, ORANGE_LIGHT, LOOK.enamel, 12)
  b.ball(0.145, 0, 1.62, 0.40, ORANGE_LIGHT, LOOK.enamel, { s: [0.9, 0.95, 1.1] })
  b.box(0.045, 0.12, 0.10, 0.036, 1.70, 0.30, ORANGE, LOOK.enamel, 0.015, { rx: -0.55, rz: 0.12 })
  b.box(0.045, 0.12, 0.10, -0.036, 1.70, 0.30, ORANGE_DEEP, LOOK.enamel, 0.015, { rx: -0.55, rz: -0.12 })

  // Long tapered beak and hanging throat pouch, facing +Z.
  limb(b, [0, 1.63, 0.51], [0, 1.585, 0.78], 0.08, 0.012, BEAK, LOOK.enamel, 12)
  b.ball(0.085, 0, 1.555, 0.58, BEAK_DEEP, LOOK.enamel, { s: [0.72, 0.65, 1.35] })

  // Bright eyes on both sides of the head.
  b.ball(0.036, 0.10, 1.655, 0.475, EYE_WHITE, LOOK.gloss)
  b.ball(0.036, -0.10, 1.655, 0.475, EYE_WHITE, LOOK.gloss)
  b.ball(0.018, 0.128, 1.66, 0.49, INK, LOOK.gloss)
  b.ball(0.018, -0.128, 1.66, 0.49, INK, LOOK.gloss)

  // Broad spread wings: shoulder, mid panel, outer panel, two primaries, joint.
  for (const s of [-1, 1] as const) {
    b.ball(0.09, s * 0.20, 1.32, 0.02, ORANGE, LOOK.enamel)
    b.box(0.44, 0.19, 0.30, s * 0.34, 1.36, 0.02, ORANGE, LOOK.enamel, 0.045, { rz: s * 0.32, ry: s * 0.12 })
    b.box(0.38, 0.13, 0.30, s * 0.54, 1.46, -0.02, ORANGE_LIGHT, LOOK.enamel, 0.035, { rz: s * 0.48, ry: s * 0.10 })
    b.box(0.30, 0.10, 0.26, s * 0.62, 1.54, -0.04, ORANGE, LOOK.enamel, 0.03, { rz: s * 0.60, ry: s * 0.12 })
    b.box(0.22, 0.06, 0.16, s * 0.68, 1.62, -0.08, ORANGE_DEEP, LOOK.enamel, 0.022, { rz: s * 0.75, ry: s * 0.18 })
    b.box(0.20, 0.055, 0.15, s * 0.64, 1.57, -0.14, ORANGE_DEEP, LOOK.enamel, 0.02, { rz: s * 0.42, ry: s * 0.35 })
  }
}

/** Point on a tilted, yawed orbit around the central globe. */
function orbitPoint(radius: number, tilt: number, yaw: number, theta: number): V3 {
  const x0 = Math.cos(theta) * radius
  const y0 = Math.sin(theta) * radius * Math.sin(tilt)
  const z0 = Math.sin(theta) * radius * Math.cos(tilt)
  return [
    x0 * Math.cos(yaw) + z0 * Math.sin(yaw),
    ORRERY_Y + y0,
    -x0 * Math.sin(yaw) + z0 * Math.cos(yaw),
  ]
}

/** 03: Patinated-brass planet orrery with tilted orbits and a striped globe. */
function orrery(b: Batch): void {
  // Stepped brass foot and turned stem.
  b.cyl(0.31, 0.34, 0.06, 0, 0.03, 0, BRASS, LOOK.metal, 20)
  b.cyl(0.24, 0.27, 0.05, 0, 0.085, 0, BRASS_AGED, LOOK.metal, 16)
  b.ring(0.15, 0.022, 0, 0.12, 0, BRASS_LIGHT, LOOK.metal, { rx: Math.PI / 2 }, 22)
  b.spin(
    [[0.13, 0], [0.14, 0.03], [0.09, 0.07], [0.055, 0.18], [0.048, 0.48], [0.065, 0.56], [0.08, 0.60],
      [0.062, 0.64], [0.05, 0.72], [0.06, 0.84], [0.085, 0.93], [0.095, 0.96]],
    0, 0.10, 0, BRASS_AGED, PATINA_LOOK, 20,
  )

  // Striped central globe.
  b.ball(0.24, 0, ORRERY_Y, 0, GLOBE_DEEP, LOOK.enamel)
  b.ring(0.179, 0.014, 0, ORRERY_Y + 0.16, 0, CREAM, LOOK.enamel, { rx: Math.PI / 2 }, 28)
  b.ring(0.226, 0.016, 0, ORRERY_Y + 0.08, 0, BRASS_LIGHT, LOOK.metal, { rx: Math.PI / 2 }, 28)
  b.ring(0.24, 0.018, 0, ORRERY_Y, 0, CORAL, LOOK.enamel, { rx: Math.PI / 2 }, 28)
  b.ring(0.226, 0.016, 0, ORRERY_Y - 0.08, 0, BRASS_LIGHT, LOOK.metal, { rx: Math.PI / 2 }, 28)
  b.ring(0.179, 0.014, 0, ORRERY_Y - 0.16, 0, CREAM, LOOK.enamel, { rx: Math.PI / 2 }, 28)

  // Finial axis and orb.
  b.cyl(0.018, 0.038, 0.26, 0, 1.62, 0, BRASS_LIGHT, LOOK.metal, 12)
  b.ball(0.045, 0, 1.755, 0, BRASS_LIGHT, LOOK.metal)

  const orbits = [
    { radius: 0.50, tube: 0.021, tilt: 0.24, yaw: 0.45, color: BRASS_LIGHT, look: LOOK.metal },
    { radius: 0.63, tube: 0.024, tilt: 0.50, yaw: 1.65, color: PATINA, look: PATINA_LOOK },
    { radius: 0.76, tube: 0.022, tilt: 0.34, yaw: 2.70, color: BRASS, look: LOOK.metal },
  ] as const

  for (const o of orbits) {
    b.at(0, ORRERY_Y, 0, o.yaw, () => {
      b.ring(o.radius, o.tube, 0, 0, 0, o.color, o.look, { rx: Math.PI / 2 - o.tilt }, 36)
    })
    const start: V3 = [Math.cos(o.yaw) * 0.21, ORRERY_Y, -Math.sin(o.yaw) * 0.21]
    const end: V3 = [Math.cos(o.yaw) * o.radius, ORRERY_Y, -Math.sin(o.yaw) * o.radius]
    limb(b, start, end, 0.018, 0.018, BRASS_AGED, LOOK.metal, 8)
  }

  // Planets seated on the orbits, plus a ringed middle planet.
  const pA = orbitPoint(orbits[0].radius, orbits[0].tilt, orbits[0].yaw, 2.10)
  b.ball(0.065, pA[0], pA[1], pA[2], CREAM, LOOK.enamel)

  const pB = orbitPoint(orbits[1].radius, orbits[1].tilt, orbits[1].yaw, 1.15)
  b.ball(0.08, pB[0], pB[1], pB[2], CORAL, LOOK.enamel)
  b.ring(0.105, 0.012, pB[0], pB[1], pB[2], BRASS_LIGHT, LOOK.metal, { rx: 1.15, rz: 0.35 }, 20)
  b.cyl(0.008, 0.008, 0.21, pB[0], pB[1], pB[2], BRASS_LIGHT, LOOK.metal, 8, { rx: 1.15, rz: 0.35 })

  const pC = orbitPoint(orbits[2].radius, orbits[2].tilt, orbits[2].yaw, 3.65)
  b.ball(0.068, pC[0], pC[1], pC[2], TEAL, LOOK.enamel)

  const pD = orbitPoint(orbits[2].radius, orbits[2].tilt, orbits[2].yaw, 0.65)
  b.ball(0.05, pD[0], pD[1], pD[2], GOLD, LOOK.enamel)
}

export function kinetic(b: Batch, variant: number): void {
  if (variant === 1) seabird(b)
  else if (variant === 2) orrery(b)
  else ribbon(b)
}
