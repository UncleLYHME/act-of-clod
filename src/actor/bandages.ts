import * as THREE from 'three'
import { Batch } from '../gfx/batch.ts'
import { LOOK } from '../gfx/surface.ts'
import type { Part } from '../rules/claim.ts'
import type { Worn } from '../rules/shop.ts'
import type { Stage } from '../rules/wear.ts'
import { edge, levels, turn, type Fit, type Touch } from './fit.ts'

const GAUZE = 0xf4ecdc, SHADE = 0xddd0ba, BLOOD = 0xcf4438

/** [length, radius with a sleeve or trouser leg, radius of the bare arm of a short-sleeved shirt] of the limb segments, centred on their bodies. */
const LIMBS: Partial<Record<Part, readonly [number, number, number]>> = { armL: [0.24, 0.086, 0.1], armR: [0.24, 0.086, 0.1], foreL: [0.22, 0.069, 0.057], foreR: [0.22, 0.069, 0.057], thighL: [0.28, 0.113, 0.113], thighR: [0.28, 0.113, 0.113], shinL: [0.3, 0.096, 0.096], shinR: [0.3, 0.096, 0.096] }

function plaster(b: Batch, x: number, y: number, z: number, ry: number, k = 1): void {
  b.at(x, y, z, ry, () => {
    for (const rz of [0.78, -0.78]) b.box(0.15 * k, 0.046 * k, 0.012, 0, 0, 0, 0xf0b98a, LOOK.matte, 0.006, { rz }).box(0.05 * k, 0.036 * k, 0.015, 0, 0, 0, 0xfbe9d2, LOOK.matte, 0, { rz })
  })
}
/** A sleeve of something with soft ends, so that a bent knee does not show the inside of a tin can. */
function sleeve(b: Batch, r: number, len: number, color: number): void {
  const e = len / 2
  b.spin([[0, -e - 0.03], [r * 0.6, -e - 0.022], [r * 0.93, -e], [r, -e + 0.025], [r, e - 0.025], [r * 0.93, e], [r * 0.6, e + 0.022], [0, e + 0.03]], 0, 0, 0, color, LOOK.matte, 18)
}

function limb(b: Batch, p: Part, stage: Stage, bare: boolean): void {
  const [len, cloth, skin] = LIMBS[p] ?? [0.2, 0.08, 0.08], r = bare ? skin : cloth, left = p.endsWith('L') ? 1 : -1
  if (stage === 1) {
    // goes round, because a flat plaster on a thin arm sticks out like a biscuit
    b.put(new THREE.CylinderGeometry(r + 0.009, r + 0.009, 0.05, 16, 1, true), 0xf0b98a, LOOK.matte, 0, 0.01, 0, { rz: 0.16 })
    for (const s of [left, 0]) b.at(0, 0.01, 0, s ? (s * Math.PI) / 2 : 0, () => b.box(0.05, 0.04, 0.012, 0, 0, r + 0.008, 0xfbe9d2, LOOK.matte, 0.004))
  } else if (stage === 2) {
    const n = 4, h = (len * 0.72) / n
    sleeve(b, r * 1.1, len * 0.72, SHADE)
    for (let i = 0; i < n; i++) b.put(new THREE.CylinderGeometry(r * (1.15 + (i % 2) * 0.03), r * (1.18 - (i % 2) * 0.03), h * 1.15, 16, 1, true), i % 2 ? SHADE : GAUZE, LOOK.matte, 0, (i - (n - 1) / 2) * h, 0, { rz: (i % 2 ? 1 : -1) * 0.07 })
    b.ball(0.024, left * r * 1.17, 0.01, 0.02, BLOOD, LOOK.matte, { s: [0.4, 1.2, 1] })
  } else if (stage === 3) {
    // plaster cast, already signed by everyone who was there
    const c = Math.max(r * 1.4, 0.094)
    sleeve(b, c, len, 0xfaf6ee)
    for (const e of [-1, 1]) b.ring(c * 0.97, 0.016, 0, e * (len / 2 - 0.012), 0, SHADE, LOOK.matte, { rx: Math.PI / 2 }, 18)
    for (let i = 0; i < 4; i++) b.box(0.07, 0.012, 0.006, Math.sin(i * 1.7) * c, -len * 0.3 + i * len * 0.2, Math.cos(i * 1.7) * c, [0x2b59b8, 0xcf3a2f, 0x3f8f4a][i % 3] ?? 0, LOOK.matte, 0, { ry: i * 1.7, rz: 0.3 - (i % 2) * 0.5 })
  }
}

/** What the first-aider finds when they get there. */
export interface Patient {
  /** Shape of the part with everything worn on it. */
  fit: Fit | null
  /** Glasses, if any. */
  eyes: Fit | null
  worn: Worn
  helmet: boolean
  shortSleeves: boolean
}
const FRONT = new THREE.Vector3(0, 0, -1), BACK = new THREE.Vector3(0, 0, 1), DOWN = new THREE.Vector3(0, -1, 0)

const feel = (fit: Fit, x: number, y: number, behind: boolean): Touch | null => fit.touch(new THREE.Vector3(x, y, behind ? -1 : 1), behind ? BACK : FRONT)
/** Where a plaster goes on the parts that are measured for it, how big it is, and whether that is round the back. */
const PLASTERS = { head: [0.15, -0.105, 1], chest: [-0.1, -0.1, 1.2], pelvis: [0.08, -0.02, 1.2, true] } as const
/** Plaster on whatever is there, trousers and breastplates included. */
function stick(b: Batch, fit: Fit, x: number, y: number, k: number, behind = false): void {
  const t = feel(fit, x, y, behind)
  if (t) plaster(b, t.at.x + Math.sin(t.ry) * 0.006, y, t.at.z + Math.cos(t.ry) * 0.006, t.ry, k)
}
interface Turns { heights: readonly number[]; reach: number; tall: number }
function gauze(b: Batch, fit: Fit, { heights, reach, tall }: Turns): void {
  heights.forEach((y, i) => {
    const g = turn(fit, y, tall, reach, i % 2 ? 0.014 : 0.01, (i % 2 ? 1 : -1) * 0.05)
    if (g) b.put(g, i % 2 ? SHADE : GAUZE, LOOK.matte)
  })
}
/** Where there is room for gauze under, on or over a hat. The second list is for bad days. */
const HAT_TURNS: Record<string, readonly [readonly number[], readonly number[]]> = {
  cone: [[0.13, 0.166], [0.3, 0.336, 0.372]],
  crown: [[0.135, 0.17], []],
  chicken: [[0.135, 0.17, 0.206], []],
  viking: [[0.156, 0.192, 0.228], [0.262, 0.294]],
  teacosy: [[0.156, 0.192, 0.228], [0.264, 0.3]],
  bucket: [[0.156, 0.192, 0.228], [0.264, 0.3]],
  beacon: [[0.135, 0.17, 0.206], []],
  propeller: [[0.136, 0.172, 0.208], [0.244, 0.276]],
}
const TURNS: readonly [readonly number[], readonly number[]] = [[0.138, 0.174, 0.21], [0.246, 0.28]]
/** Big hair either goes inside the bandage or stays out of it; anything in between looks like a shelf. */
const HAIR_REACH: Record<string, number> = { afro: 0.46, rainbow: 0.25 }
/** Glasses nobody could see a bandaged eye through. */
const DARK = new Set(['shades', 'goggles', 'cinema', 'stars', 'visor'])

/** How the gauze goes round the parts that are measured for it. */
function turnsOf(p: 'head' | 'chest' | 'pelvis', stage: Stage, worn: Worn): Turns {
  if (p === 'head') {
    const [some, more] = HAT_TURNS[worn.hat ?? ''] ?? TURNS
    return { heights: stage === 3 ? [...some, ...more] : some, reach: (worn.hat ? undefined : HAIR_REACH[worn.hair ?? '']) ?? 0.325, tall: 0.05 }
  }
  // no higher than the armpits
  if (p === 'chest') return { heights: stage === 3 ? [-0.25, -0.2, -0.15, -0.1, -0.05, 0] : [-0.15, -0.1, -0.05], reach: 0.5, tall: 0.066 }
  // armour hangs down to about here
  return { heights: worn.body ? [-0.065, -0.025] : [-0.03, 0.025], reach: 0.4, tall: 0.066 }
}
/** The places that are felt for by hand. */
const forehead = (fit: Fit): Touch | null => fit.touch(new THREE.Vector3(0.06, 1, 0), DOWN)
const lensOf = (eyes: Fit | null, worn: Worn): Touch | null => (DARK.has(worn.eyes ?? '') ? eyes?.touch(new THREE.Vector3(-0.09, 0.045, 1), FRONT) ?? null : null)

function headache(b: Batch, stage: Stage, { fit, eyes, worn, helmet }: Patient): void {
  if (!fit) return
  if (stage === 1) return stick(b, fit, ...PLASTERS.head)
  const turns = turnsOf('head', stage, worn), { reach } = turns
  gauze(b, fit, turns)
  const y = turns.heights[1] ?? 0.17, g = fit.girth(y, reach)
  if (g) {
    const [x, z] = edge(g, 0.5, 0.016), [kx, kz] = edge(g, -1.9, 0.02)
    b.ball(0.036, x, y, z, BLOOD, LOOK.matte, { s: [1.2, 1, 0.35], ry: 0.5 })
    b.box(0.05, 0.13, 0.02, kx, y - 0.08, kz, GAUZE, LOOK.matte, 0.005, { rz: 0.4 }).box(0.05, 0.1, 0.02, kx - 0.006, y - 0.06, kz + 0.05, SHADE, LOOK.matte, 0.005, { rz: -0.3 })
  }
  // a lump that refuses to stay under it, unless there is a hat or a hairdo to hide it
  const top = forehead(fit)
  if (!worn.hat && !helmet && top && top.at.y < 0.32) b.ball(0.08, 0.06, Math.max(0.27, top.at.y), 0, 0xe8806a, LOOK.matte, { s: [1, 1.15, 1] })
  if (stage < 3) return
  // one eye is quite enough for this line of work; whoever has a patch has already done their bit
  if (worn.eyes !== 'patch') {
    const lens = lensOf(eyes, worn), z = lens ? lens.at.z + 0.004 : 0.262
    b.box(lens ? 0.12 : 0.17, lens ? 0.1 : 0.15, lens ? 0.02 : 0.036, -0.09, 0.045, z, GAUZE, LOOK.matte, 0.01, { ry: lens ? -0.1 : -0.22, rz: 0.12 })
    if (lens) for (const rz of [0.7, -0.7]) b.box(0.2, 0.03, 0.012, -0.09, 0.045, z + 0.012, SHADE, LOOK.matte, 0.004, { ry: -0.1, rz })
    else b.box(0.14, 0.05, 0.03, -0.185, 0.085, 0.2, SHADE, LOOK.matte, 0.01, { ry: -0.7, rz: -0.5 })
  }
  // neck brace
  b.cyl(0.175, 0.19, 0.15, 0, -0.27, 0.01, 0xf0dcc0, LOOK.rubber, 20).ring(0.18, 0.02, 0, -0.2, 0.01, 0xd9bfa0, LOOK.rubber, { rx: Math.PI / 2 }, 20)
}

/**
 * Takes the measurements for every bandage a part could ever need, one with each step. All of them at once are the most
 * work there is in a bandage by far, and the middle of a crash is no time for it. `bandage` measures whatever is not done yet.
 */
export function* sizeUp(p: Part, { fit, eyes, worn }: Patient): Generator<void> {
  if (!fit || (p !== 'head' && p !== 'chest' && p !== 'pelvis')) return
  yield void fit.unfold()
  const { heights, reach, tall } = turnsOf(p, 3, worn)
  for (const y of heights) {
    for (const at of levels(y, tall)) yield void fit.girth(at, reach)
    // once round, for practice
    yield void turn(fit, y, tall, reach, 0)
  }
  const [x, y, , behind = false] = PLASTERS[p]
  yield void feel(fit, x, y, behind)
  if (p === 'head') {
    yield void forehead(fit)
    yield void lensOf(eyes, worn)
  }
  fit.fold()
  eyes?.fold()
}

/** What a part looks like after a while in this job. Null when it is fine. */
export function bandage(p: Part, stage: Stage, who: Patient): THREE.Object3D | null {
  if (stage === 0) return null
  const b = new Batch(), { fit, worn } = who
  switch (p) {
    case 'head': headache(b, stage, who); break
    case 'chest':
      if (!fit) break
      if (stage === 1) stick(b, fit, ...PLASTERS.chest)
      else gauze(b, fit, turnsOf(p, stage, worn))
      break
    case 'pelvis':
      if (!fit) break
      if (stage === 1) stick(b, fit, ...PLASTERS.pelvis)
      else gauze(b, fit, turnsOf(p, stage, worn))
      // the inflatable ring nobody talks about
      if (stage === 3) b.ring(0.27, 0.075, 0, -0.06, -0.02, 0xf08aa5, LOOK.gloss, { rx: Math.PI / 2 }, 26)
      break
    default: limb(b, p, stage, who.shortSleeves)
  }
  return b.mesh()
}

/** Smallest first, so that no step has to work out much that is new. The right side is made of the same shapes as the left. */
const REHEARSAL = ['foreL', 'armL', 'thighL', 'shinL', 'chest', 'pelvis', 'head'] as const satisfies readonly Part[]
/**
 * First aid for somebody who is still in one piece, a little with each step: measure them, then put on one of everything
 * and throw it away. The first bandage of its kind takes several times longer than the next.
 */
export function* practise(who: (p: Part) => Patient): Generator<void> {
  for (const p of ['head', 'chest', 'pelvis'] as const) yield* sizeUp(p, who(p))
  for (const p of REHEARSAL) for (const stage of [1, 2, 3] as const) yield void bandage(p, stage, who(p))
}
