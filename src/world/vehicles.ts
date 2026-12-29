import { checks, jamb, tray } from './car-door.ts'
import { MOTORS, type Motor } from './cars/motors.ts'
import { carPart, distance } from './cars/views.ts'
import { rolling } from './axles.ts'
import * as THREE from 'three'
import { column, RIM, TILT } from '../actor/steering.ts'
import { nose, tail, TRIM, wings } from './bodywork.ts'
import { where } from './bangs.ts'
import type { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Shape, ThingSpec } from '../physics/thing.ts'
import type { Cabin, Pane } from './cabins.ts'
import type { Site } from './context.ts'

function wheel(b: Batch, x: number, y: number, z: number, r: number): void {
  b.cyl(r, r, 0.24, x, y, z, 0x2b2c38, LOOK.rubber, 16, { rz: Math.PI / 2 })
  b.cyl(r * 0.58, r * 0.58, 0.26, x, y, z, 0xd0ccc0, LOOK.metal, 12, { rz: Math.PI / 2 })
  b.cyl(r * 0.2, r * 0.2, 0.28, x, y, z, 0x4b4e5e, LOOK.metal, 8, { rz: Math.PI / 2 })
}

const DARK = 0x3b3d4e, SEAT = 0x75607a
/** Triangle of bodywork between a window and a screen that leans, in the plane of the side it is on. */
function gusset(b: Batch, x: number, low: number, high: number, from: number, to: number, color: number): void {
  const s = new THREE.Shape([new THREE.Vector2(-from, low), new THREE.Vector2(-to, low), new THREE.Vector2(-from, high)])
  b.put(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03), color, LOOK.gloss, x, 0, 0, { ry: Math.PI / 2 })
}
/** Upholstered front seats and footwells exposed by the side doors. */
function inside(b: Batch, o: { floor: number; from: number; to: number; w: number; wheel: readonly [number, number, number]; seats: readonly (readonly [x: number, z: number, w: number])[] }): void {
  const { floor: y } = o
  const van = y > .5, bottom = jamb(van).low + .002, well = tray(van)
  const view = distance(b)
  if (view < 2) {
    const shaft = van ? .22 : .37
    b.cyl(.032, .041, shaft, o.wheel[0], o.wheel[1] - .5 * shaft * Math.sin(TILT), o.wheel[2] + .5 * shaft * Math.cos(TILT),
      TRIM, LOOK.rubber, view ? 6 : 16, { rx: TILT - Math.PI / 2 })
  }
  if (view) {
    b.box(o.w, .041, o.to - o.from, 0, bottom, (o.from + o.to) / 2, DARK, LOOK.rubber, 0)
    b.box(o.w - .08, .19, .2, 0, y + .044, o.to - .13, DARK, LOOK.matte, 0)
    if (view === 1) b.put(new THREE.TorusGeometry(RIM, .019, 4, 12), 0x242332, LOOK.rubber, ...o.wheel, { rx: TILT })
    for (const [x, z, w] of o.seats) {
      b.box(w, w > 1 ? .25 : .735, .123, x, y + (w > 1 ? .123 : .029), z, SEAT, LOOK.matte, 0)
      for (const u of w > 1 ? [-.356, .356] : [x]) b.box(.24, .15, .09, u, y + (w > 1 ? .293 : .46), z, SEAT, LOOK.matte, 0)
    }
    return
  }
  // A dark rubber lip on the cabin side of the top edge of the glass.
  // Otherwise beads on the sloping screen project over the roof lining.
  if (van) b.box(1.71, .034, .067, 0, 1.24, 1.392, TRIM, LOOK.rubber, .011)
  else b.box(1.438, .027, .063, 0, .951, .35, TRIM, LOOK.rubber, .01)
  if (!van) b.box(o.w, .04, 1.01, 0, y + .01, -.838, DARK, LOOK.matte, 0)
  b.box(o.w, .015, van ? .846 : 1, 0, bottom, van ? 1.225 : .162, 0x302e43, LOOK.rubber, .004)
  b.box(.176, .014, .402, 0, well.y - .007, well.z, TRIM, LOOK.rubber, .005)
  for (const s of [-1, 1]) {
    b.box(.03, .126, .412, s * .078, well.y + .055, well.z, DARK, LOOK.matte, .012)
    b.box(.15, .103, .024, 0, well.y + .049, well.z + s * .192, DARK, LOOK.matte, .009)
  }
  b.box(o.w - .05, .16, .15, 0, y - .045, o.to - .126, DARK, LOOK.rubber, .032)
  b.box(o.w - 0.08, 0.13, 0.2, 0, y + 0.08, o.to - 0.13, 0x3a3c4a, LOOK.matte, 0.04)
  b.ring(RIM, 0.019, ...o.wheel, 0x242332, LOOK.rubber, { rx: TILT }, 36)
  for (const [x, z, w] of o.seats) {
    if (w > 1) {
      b.box(w, 0.25, 0.12, x, y + 0.123, z, SEAT, LOOK.matte, 0.045)
      for (const e of [-1, 1]) {
        b.box(0.244, 0.115, 0.094, e * 0.356, y + 0.293, z, SEAT, LOOK.matte, 0.039)
        b.box(0.017, 0.198, 0.011, e * 0.321, y + 0.124, z - 0.059, DARK, LOOK.matte, 0)
      }
      continue
    }
    b.box(w - .072, .13, .398, x, bottom + .065, z + .27, DARK, LOOK.rubber, .041)
    b.box(w, .115, .482, x, y - .36, z + .246, SEAT, LOOK.matte, .046)
    b.box(w, .735, .123, x, y + .029, z, SEAT, LOOK.matte, .051, { rx: -.081 })
    for (const side of [-1, 1]) {
      b.box(.056, .093, .406, x + side * (w / 2 - .031), y - .313, z + .262, 0x948096, LOOK.matte, .025)
      b.box(.056, .63, .088, x + side * (w / 2 - .031), y + .016, z + .038, 0x948096, LOOK.matte, .027, { rx: -.081 })
    }
    b.box(0.24, 0.15, 0.09, x, y + 0.46, z, SEAT, LOOK.matte, 0.04)
  }
}

// Each paint job shares one mesh in storage and on the road.
const MOVING = 0x5f9a8a
const tags: Record<number, string> = {
  0x159a9b: 'CL34N', 0x3a82af: 'FL1P', 0xd9583f: 'D3NT', 0x3f7f9f: 'GL1DE', 0x5f9a8a: 'G0G0', 0xe0c9a0: 'EX1T', 0x7a5f8f: 'CL0D',
  0xf4f4f0: '911', 0x4f8f9f: 'F1X1T', 0xe8e0d0: 'L1VE', 0x3f3a7a: 'L1T',
  0xf0d9b5: '1C1NG', 0xf7e3ea: '1CE', 0x5f7f3f: 'L1FT', 0x2f313c: 'G0NE',
}

/** A two-tone city car, nose towards +z. */
const plate = (color: number, taxi: boolean) => taxi ? 'T4XI' : tags[color] ?? 'L8'
const roofPaint = (color: number) => color === 0x3f7f9f || color === 0xd9583f || color === 0x159a9b ? 0xf6e7c9 : color
function hatch(b: Batch, color: number, taxi: boolean): void {
  wings(b, color, false)
  nose(b, false)
  tail(b, false, plate(color, taxi))
  const roof = roofPaint(color)
  b.box(1.54, 0.14, 1.54, 0, 1.018, -0.33, roof, LOOK.gloss, 0.07)
  b.box(1.5, 0.057, 0.175, 0, 0.989, -1.112, roof, LOOK.gloss, 0.026)
  b.box(1.43, 0.05, 0.075, 0, 0.94, -1.064, TRIM, LOOK.rubber, 0.02)
  b.box(0.56, 0.036, 0.02, 0, 0.945, -1.11, 0xb22633, LOOK.gloss, 0.01)
  b.box(1.49, 0.035, 0.06, 0, 0.333, 0.93, TRIM, LOOK.rubber, 0.01)
  b.box(1.45, 0.041, 0.078, 0, 0.34, -1.391, TRIM, LOOK.rubber, 0.01)
  b.ring(0.048, 0.011, 0, 0.16, -1.756, 0xdfe4e4, LOOK.metal, {}, 16)
  b.box(0.093, 0.014, 0.028, 0, 0.16, -1.751, 0xeab950, LOOK.metal, 0)
  b.ball(0.06, 0, 1.091, -0.804, TRIM, LOOK.rubber, { s: [0.6, 0.5, 1.32] })
  b.cyl(0.006, 0.012, 0.33, 0, 1.222, -0.899, TRIM, LOOK.rubber, 6, { rx: -0.62 })
  b.ring(0.083, 0.005, -0.881, 0.145, -0.737, TRIM, LOOK.rubber, { ry: Math.PI / 2 }, 14)
  inside(b, { floor: 0.31, from: -1.34, to: 0.897, w: 1.46, wheel: column(false), seats: [[0.36, -0.3, 0.5], [-0.36, -0.3, 0.5], [0, -1.02, 1.3]] })
  for (const e of [-1, 1]) {
    b.box(0.096, 0.89, 0.09, e * 0.72, 0.64, 0.655, color, LOOK.gloss, 0.02, { rx: -0.73 })
    b.box(0.125, 0.78, 0.12, e * 0.72, 0.64, -1.223, color, LOOK.gloss, 0.022, { rx: 0.505 })
    b.box(0.07, 0.68, 0.098, e * 0.745, 0.64, -0.34, TRIM, LOOK.rubber, 0.02)
    gusset(b, e * 0.745, 0.312, 0.95, 0.36, 0.94, 0x374f63)
    gusset(b, e * 0.745, 0.312, 0.95, -1.06, -1.4, color)
    for (const [z, l] of [[-.87, 1.06], [.802, .289]] as const) {
      b.box(.04, .04, l, e * .754, .327, z, TRIM, LOOK.rubber, .01)
      b.box(.02, .02, l, e * .77, .351, z, 0xe1e0d6, LOOK.metal, 0)
    }
    b.box(.028, .075, .29, e * .885, -.17, -.494, 0x3e4952, LOOK.rubber, .01)
    if (taxi) checks(b, e, false)
  }
  if (color === 0xd9583f && !taxi) {
    // A short roof spoiler, two bonnet vents and dark sill extensions.
    b.box(1.582, .064, .273, 0, 1.041, -1.161, TRIM, LOOK.gloss, .028, { rx: .124 })
    for (const e of [-1, 1]) {
      b.box(.067, .057, .934, e * .862, -.294, .028, TRIM, LOOK.rubber, .018)
      for (let j = 0; j < 3; j++) {
        const z = 1.149 + j * .068
        b.box(.219, .018, .04, e * .408, .328 - (z - .93) * .15, z, TRIM, LOOK.matte, .006, { rx: .148 })
      }
    }
  } else if (color === 0x3f7f9f && !taxi) {
    for (const e of [-1, 1]) {
      const x = e * .602
      if (distance(b)) {
        b.box(.052, .052, 1.21, x, 1.141, -.303, TRIM, LOOK.metal, 0)
        for (const z of [-.861, .25]) b.box(.052, .14, .055, x, 1.085, z, TRIM, LOOK.metal, 0)
      } else b.pipe([[x, 1.061, -.99], [x, 1.146, -.85], [x, 1.146, .254], [x, 1.061, .361]], .026, TRIM, LOOK.metal, 9)
    }
  }
  if (taxi) {
    b.box(0.72, 0.2, 0.26, 0, 1.17, -0.3, 0xfff0c4, LOOK.glow, 0.05)
  } else if (color === MOVING) {
    // somebody is moving house
    b.box(0.9, 0.34, 1.2, 0, 1.24, -0.3, 0x8a5227, LOOK.wood, 0.05)
    b.box(0.6, 0.26, 0.8, 0.1, 1.53, -0.3, 0xcf8a5a, LOOK.paint, 0.05, { ry: 0.2 })
    if (distance(b) < 2) for (const z of [-.553, -.062]) {
      b.pipe([[-.724, 1.007, z], [-.461, 1.351, z], [-.211, 1.671, z], [.425, 1.671, z],
        [.462, 1.364, z], [.721, 1.008, z]], .019, 0x344452, LOOK.rubber, 7)
    }
  }
}
const SIDE = Math.PI / 2
const HATCH: Cabin = {
  size: 0.85,
  panes: [
    { at: [0, 0.64, 0.655], w: 1.38, h: 0.89, ry: 0, lean: 0.73, screen: true }, { at: [0, 0.64, -1.223], w: 1.36, h: 0.76, ry: Math.PI, lean: 0.505 },
    ...[-1, 1].flatMap((e): Pane[] => [{ at: [e * 0.75, 0.64, 0.035], w: 0.65, h: 0.66, ry: e * SIDE, door: e }, { at: [e * 0.75, 0.64, -0.73], w: 0.67, h: 0.66, ry: e * SIDE }]),
  ],
  seats: [{ at: [-0.36, 0.2, -0.06], drives: true }, { at: [0.36, 0.2, -0.06] }, { at: [0.36, 0.2, -0.76] }, { at: [-0.36, 0.2, -0.76] }],
}

/** Shared windscreen, door jambs and cab. A float carries its load
 * directly over the wheel arches, below the van's usual belt line. */
export function vanCab(b: Batch, color: number, tag: string, open = false): void {
  wings(b, color, true, open)
  nose(b, true, open ? color : undefined)
  tail(b, true, tag, open)
  b.box(1.86, 0.133, 0.958, 0, 1.314, 1.007, color, LOOK.gloss, 0.065)
  inside(b, { floor: 0.645, from: 0.78, to: 1.76, w: 1.66, wheel: column(true), seats: [[0.42, 0.88, 0.52], [-0.42, 0.88, 0.52]] })
  b.box(1.76, 0.054, 0.095, 0, 0.629, 1.783, TRIM, LOOK.rubber, 0.012)
  for (const e of [-1, 1]) {
    b.box(0.09, 0.74, 0.095, e * 0.86, 0.947, 1.6, color, LOOK.gloss, 0.02, { rx: -0.537 })
    gusset(b, e * 0.885, 0.62, 1.25, 1.42, 1.78, 0x3b5269)
    b.box(0.066, 0.73, 0.109, e * 0.869, 0.953, 0.8, TRIM, LOOK.rubber, 0.02)
    // The powered step retracts into this slot under the door.
    b.box(.038, .108, .483, e * .97, -.318, .58, TRIM, LOOK.rubber, .016)
  }
}

function van(b: Batch, color: number, band: number): void {
  vanCab(b, color, tags[color] ?? 'L8')
  b.box(1.945, 0.945, 2.725, 0, 0.919, -0.55, color, LOOK.gloss, 0.143)
  if (distance(b)) b.box(1.973, .24, 2.666, 0, .277, -.55, band, LOOK.paint, .025)
  else b.put(new THREE.BoxGeometry(1.973, .24, 2.666, 1, 2, 18), band, LOOK.enamel, 0, .277, -.55)
  for (const e of [-1, 1]) {
    // Sliding door runners and pressings in the cargo bay.
    b.box(0.034, 0.047, 2.37, e * 0.971, 0.512, -0.525, TRIM, LOOK.rubber, 0.012)
    b.box(0.056, 0.37, 2.02, e * 0.954, 0.942, -0.506, new THREE.Color(color).multiplyScalar(0.82), LOOK.gloss, 0.025)
    for (const z of [-1.49, 0.49]) b.box(0.038, 0.31, 0.052, e * 0.972, 0.942, z, color, LOOK.gloss, 0.014)
    if (distance(b)) b.box(.032, .085, 2.035, e * .972, .039, -.22, TRIM, LOOK.rubber, .015)
    else b.put(new THREE.BoxGeometry(.032, .085, 2.035, 1, 1, 14), TRIM, LOOK.rubber, e * .972, .039, -.22)
    b.box(0.065, 0.17, 0.046, e * 0.983, 0.811, 0.641, TRIM, LOOK.metal, 0.012)
    b.box(0.759, 0.69, 0.055, e * 0.394, 0.916, -1.907, TRIM, LOOK.rubber, 0.027)
    b.box(0.689, 0.62, 0.038, e * 0.394, 0.916, -1.926, 0x374e62, LOOK.gloss, 0.016)
    b.box(0.592, 0.052, 0.056, e * 0.394, 0.744, -1.93, 0x48637a, LOOK.gloss, 0.001)
    for (const y of [0.465, 1.19]) b.box(0.133, 0.069, 0.057, e * 0.803, y, -1.918, 0x687183, LOOK.metal, 0.022)
  }
  b.box(0.019, 1.06, 0.028, 0, 0.784, -1.925, TRIM, LOOK.matte, 0)
  b.box(0.236, 0.062, 0.073, 0.17, 0.46, -1.925, TRIM, LOOK.rubber, 0.02)
  b.box(0.544, 0.041, 0.034, 0, 1.286, -1.91, 0xb72d39, LOOK.gloss, 0.015)
}
const CAB: Cabin = {
  size: 0.8,
  panes: [{ at: [0, 0.947, 1.6], w: 1.64, h: 0.7, ry: 0, lean: 0.537, screen: true }, ...[-1, 1].map((e): Pane => ({ at: [e * 0.89, 0.947, 1.11], w: 0.62, h: 0.61, ry: e * SIDE, door: e }))],
  seats: [{ at: [-0.42, 0.54, 1.08], drives: true }, { at: [0.42, 0.54, 1.08] }],
}

export const CAR_COLORS = [0xd9583f, 0x3f7f9f, 0x5f9a8a, 0xe0c9a0, 0x7a5f8f] as const

const MODELS: Record<number, readonly [string, Motor]> = {
  0xd9583f: ['Hot hatch', MOTORS.sport],
  0x3f7f9f: ['Tourer', MOTORS.touring],
  [MOVING]: ['Moving day', MOTORS.laden],
  0xe0c9a0: ['City runabout', MOTORS.city],
  0x3a82af: ['Stunt double', MOTORS.stunt],
  0x159a9b: ['Courtesy car', MOTORS.courtesy],
}

export function carSpec(at: readonly [number, number, number], ry: number, color: number, taxi = false): ThingSpec {
  const [name, motor] = MODELS[color] ?? ['Family hatchback', MOTORS.family]
  const car = rolling(carPart(`car${color}${taxi}`, b => hatch(b, color, taxi)), false, color, { cap: roofPaint(color), taxi, tag: plate(color, taxi) })
  if (taxi || color === MOVING) car.axles!.roof = taxi ? 1.27 : 1.66
  else if (motor === MOTORS.touring) car.axles!.roof = 1.172
  return {
    name: taxi ? 'Taxi (meter running)' : name, motor: taxi ? MOTORS.taxi : motor, cover: 'motor', value: taxi ? 1500 : 1200, nature: 'loose', at: [at[0], at[1] + 0.68, at[2]], ry, mass: 340, bounce: 0.3, friction: 0.5,
    shapes: [{ kind: 'box', half: [0.87, 0.42, 1.75], at: [0, -0.1, 0] }, { kind: 'box', half: [0.76, 0.4, 0.92], at: [0, 0.68, -0.33] }], cabin: HATCH,
    debris: { bit: 'shard', color: [0xbfe3ea, color, 0xd0ccc0], n: 16 }, ...car,
  }
}

interface Van { name: string; color: number; band: number; value: number; round?: boolean; motor?: Motor }

export function vanSpec(at: readonly [number, number, number], ry: number, o: Van): ThingSpec {
  const body = carPart(`van${o.color}${o.band}`, b => van(b, o.color, o.band))
  return delivery(at, ry, o, body, [{ kind: 'box', half: [.97, .92, 1.35], at: [0, .44, -.55] }])
}

export function delivery(at: readonly [number, number, number], ry: number, o: Van, body: THREE.Object3D, rear: Shape[]): ThingSpec {
  return {
    name: o.name, motor: o.motor ?? MOTORS.panel, cover: 'motor', value: o.value, nature: 'loose', at: [at[0], at[1] + 0.83, at[2]], ry, mass: 520, bounce: 0.25, friction: 0.5,
    shapes: [...rear, { kind: 'box', half: [0.94, 0.6, 0.7], at: [0, 0.1, 1.25] }, { kind: 'box', half: [0.9, 0.34, 0.42], at: [0, 1.02, 1.16] }], cabin: CAB,
    debris: { bit: 'crumb', color: [o.color, o.band, 0xd0ccc0], n: 14 }, ...rolling(body, true, o.color, { round: o.round, tag: o.round ? 'D41' : tags[o.color] }),
  }
}

/** Parked where nobody sensible would park it. */
export function fireworksVan(s: Site, at: readonly [number, number, number], ry: number): void {
  const object = carPart('fireworks', (b) => {
    van(b, 0x3f3a7a, 0xe8b23c)
    b.box(2, 0.12, 2.6, 0, 1.44, -0.55, 0x2b2c38, LOOK.paint, 0.03)
    for (let i = 0; i < 9; i++) {
      const x = -0.72 + (i % 3) * 0.72, z = -1.45 + Math.floor(i / 3) * 0.85, c = [0xcf3a2f, 0xe8b23c, 0x3f8f8a][(i + Math.floor(i / 3)) % 3] ?? 0
      b.cyl(0.16, 0.16, 0.95, x, 1.95, z, c, LOOK.paint, 12)
      b.cyl(0.165, 0.165, 0.16, x, 1.85, z, 0xf0ead8, LOOK.paint, 12)
      b.cyl(0, 0.23, 0.42, x, 2.6, z, 0xf0ead8, LOOK.paint, 12)
    }
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) b.put(new THREE.TetrahedronGeometry(0.2), 0xe8b23c, LOOK.glow, e * 0.99, 0.82, -1.4 + i * 0.75, { s: [0.15, 1, 1] })
  })
  s.add({
    ...vanSpec(at, ry, { name: 'Fireworks van', color: 0x3f3a7a, band: 0xe8b23c, value: 2600 }), ...rolling(object, true, 0x3f3a7a, { tag: tags[0x3f3a7a] }), cover: 'hazard', nature: 'bolted', grip: 60, touchy: 7,
    onKnock: (t) => {
      s.events.mark('fireworks')
      s.events.explode(where(t), 1)
    },
  })
}

export const TRAM: Cabin = {
  size: 0.98,
  panes: [
    ...[0, Math.PI].map((ry): Pane => ({ at: [0, 0.57, ry ? -5.2 : 5.2], w: 2.06, h: 0.94, ry, screen: true })),
    ...[-1, 1].flatMap((e) => Array.from({ length: 8 }, (_, i): Pane => ({ at: [e * 1.13, 0.57, (i - 3.5) * 1.16], w: 1.02, h: 0.94, ry: e * SIDE }))),
  ],
  seats: [{ at: [0, 0.04, 4.5], drives: true }, { at: [0.6, 0.04, 2.6] }, { at: [-0.6, 0.04, 1.5] }, { at: [0.6, 0.04, 0.3] }, { at: [-0.6, 0.04, -0.8] }, { at: [0.6, 0.04, -2] }, { at: [-0.6, 0.04, -3.1] }],
  crew: { odds: [1, 0.8, 0.8, 0.7, 0.8, 0.7, 0.8], order: {} },
}
export function tramBody(b: Batch): void {
  b.box(2.3, 1.16, 10.5, 0, -0.47, 0, 0xc9432f, LOOK.gloss, 0.26)
  b.box(2.3, 0.32, 10.5, 0, 1.17, 0, 0xc9432f, LOOK.gloss, 0.14)
  b.box(2.1, 0.04, 10.1, 0, 0.12, 0, DARK, LOOK.matte, 0)
  b.box(2.4, 0.24, 10.3, 0, -0.35, 0, 0xf0e2c0, LOOK.paint, 0.06)
  b.box(2.42, 0.2, 10.4, 0, 1.2, 0, 0xf0e2c0, LOOK.paint, 0.08)
  b.box(1.7, 0.3, 8.6, 0, 1.45, 0, 0xb7b0a5, LOOK.metal, 0.1)
  for (let i = -4; i <= 4; i++) for (const e of [-1, 1]) b.box(0.08, 0.98, 0.16, e * 1.12, 0.55, i * 1.16, 0xc9432f, LOOK.gloss, 0.02)
  for (const { at: [x,, z] } of TRAM.seats) b.box(0.62, 0.5, 0.1, x, 0.36, z - 0.26, SEAT, LOOK.matte, 0.04)
  for (const e of [-1, 1]) {
    for (const x of [-1, 1]) b.box(0.1, 0.98, 0.5, x * 1.06, 0.55, e * 4.9, 0xc9432f, LOOK.gloss, 0.03)
    b.box(1.1, 0.26, 0.1, 0, 1.26, e * 5.25, 0xfff0c4, LOOK.glow, 0.04)
    for (const x of [-0.75, 0.75]) b.ball(0.17, x, -0.45, e * 5.24, 0xfff0c4, LOOK.lamp, { s: [1, 1, 0.5] })
    for (const x of [0.8, -0.8]) for (const z of [2.6, 3.8]) wheel(b, x, -1.12, e * z, 0.3)
    b.box(2.1, 0.4, 3, 0, -1.1, e * 3.2, 0x3a3c4a, LOOK.rubber, 0.08)
  }
  b.pipe([[-0.5, 1.6, -0.8], [0, 2.2, 0], [-0.5, 2.8, 0.8]], 0.04, 0x3a3c4a, LOOK.metal, 6)
  b.box(1.5, 0.05, 0.1, -0.3, 2.82, 0.8, 0x3a3c4a, LOOK.metal, 0.02)
}
