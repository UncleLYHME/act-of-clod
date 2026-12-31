import type { Effect } from '../../audio/sound.ts'
import type { Batch } from '../../gfx/batch.ts'
import type { Bit } from '../../gfx/particles.ts'
import { LOOK, type Look } from '../../gfx/surface.ts'
import type { Shape } from '../../physics/thing.ts'
import type { Cover } from '../../rules/cover.ts'

/** Two colours from the room it stands in. */
export type Tint = readonly [number, number]
type Sculpt = (b: Batch, t: Tint) => void

/** Moving pieces use the same local coordinates as the rest of the furniture. */
export interface Display {
  readonly time: number
  /** Seconds since the first knock, negative while untouched. */
  readonly hit: number
  /** The visitor, in the object's frame. */
  readonly eye: { x: number; y: number; z: number }
  readonly calm: boolean
  turn(part: number, pivot: readonly [number, number, number], rx: number, ry?: number, rz?: number, dx?: number, dy?: number, dz?: number): void
  cue(after: number, sound: Effect, k: number): void
}

export interface Item {
  name: string
  value: number
  mass: number
  half: readonly [number, number, number]
  /** A narrower contact surface inside the space reserved on the floor. */
  shapes?: readonly Shape[]
  /** Spills banknotes when hit. */
  cash?: number
  debris?: { bit: Bit; color: readonly number[]; n?: number }
  mark?: string
  cover?: Cover
  /** Over 1, it also throws whoever lands on it. */
  bounce?: number
  /** Cushioning for anyone jumping on top. */
  spring?: number
  sound?: Effect
  /** Goes off when disturbed, with this much power. */
  bang?: number
  /** Throws whoever disturbed it into the air, this fast. */
  lift?: number
  /** Origin in the middle of `half`, front towards +z. Takes a tint if it comes in more than one colour. */
  build: Sculpt
  parts?: readonly Sculpt[]
  move?: (display: Display) => void
}

/** Spring and lift can launch the player. The furniture itself must lose energy on each bounce. */
export const furnitureBounce = (item: Item): number => Math.min(.7, item.bounce ?? .2)

export const WOOD = 0xb87a44, DARK = 0x33384a, CREAM = 0xf0e6d2, NOTE = 0x7fb069, INK = 0x1d1b2b, STEEL = 0xb9bcc0, GOLD = 0xf2b82a, RED = 0xcf3a2f, LEAF = 0x4f8a45, SKIN = 0xe8b08a
export const GILT: Look = [0.25, 0.7, 0.25, 0]
export const BRIGHT = [0xd9674f, 0xf2c23a, 0x5f9fb0, 0x7fb069, 0xe88fb0, 0x9f6fd0] as const
export const bright = (i: number): number => BRIGHT[i % BRIGHT.length] ?? 0
/** Round enough for something small, at a fraction of the price. */
export const bead = (b: Batch, r: number, x: number, y: number, z: number, c: number, look: Look = LOOK.gloss, detail = 1): Batch => b.gem(r, detail, x, y, z, c, look)
export const cone = (b: Batch, r: number, h: number, x: number, y: number, z: number, c: number, look: Look = LOOK.matte, seg = 12): Batch => b.cyl(0, r, h, x, y, z, c, look, seg)
/** Four of something, at the corners. */
export const legs = (b: Batch, x: number, z: number, h: number, y: number, c: number, r = 0.04, look: Look = LOOK.wood): void => { for (const e of [-1, 1]) for (const f of [-1, 1]) b.cyl(r, r, h, e * x, y, f * z, c, look, 7) }
/** Shelves with something on them. */
export const rack = (b: Batch, wood: number, rows: number, each: (x: number, y: number, i: number, row: number) => void, n = 5): void => {
  for (const e of [-0.78, 0.78]) b.box(0.05, 1.7, 0.5, e, 0, 0, wood, LOOK.wood, 0)
  b.box(1.56, 1.7, 0.03, 0, 0, -0.24, wood, LOOK.wood, 0)
  for (let y = 0; y < rows; y++) {
    const at = -0.8 + (y * 1.6) / rows
    b.box(1.56, 0.05, 0.5, 0, at, 0, wood, LOOK.wood, 0)
    for (let i = 0; i < n; i++) each(-0.62 + (i * 1.24) / (n - 1), at + 0.03, i, y)
  }
}
