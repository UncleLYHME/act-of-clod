import { clamp, type Rng } from '../core/math.ts'
import { PATTERN } from '../gfx/surface.ts'
import type { Garment, Hair, Hat, Prop } from './body.ts'
import type { Look } from './crowd.ts'

/** How somebody gets about. Two people in the same coat should still be told apart by their walk. */
export interface Gait {
  /** Metres a second, not in a hurry, and in one. */
  walk: number
  run: number
  /** How far the legs and arms swing, in radians. */
  stride: number
  swing: number
  /** Up and down, side to side, and how far they lean into it. */
  bounce: number
  waddle: number
  lean: number
  /** Seconds they can run for before they have to stop and hold their knees. */
  puff: number
}
export interface Character { look: Look; gait: Gait; prop: Prop }

type Skin = number
const SKINS: readonly [Skin, ...Skin[]] = [0xf4cba8, 0xe8b48c, 0xd99a72, 0xc07f55, 0x9a6240, 0x7a4a30, 0x5a3524]
const HAIR: readonly [number, ...number[]] = [0x241a18, 0x3f2a20, 0x6a4028, 0x9a5f30, 0xc9683f, 0xd9b45a, 0x8a8a90, 0xe8e4dc, 0xe05f9a, 0x4f9fb0]
const COATS: readonly [number, ...number[]] = [0x5f7f9f, 0xd9904a, 0x7f9a5f, 0xc96a7f, 0x6f5f8f, 0xe0b83f, 0x3f8f8a, 0xc9483a, 0x3f4f7f, 0xe8dcc0, 0x8a5a3a, 0x9fc0d0, 0xe88fb0, 0x4f6a3f, 0x40404f]
const TROUSERS: readonly [number, ...number[]] = [0x3a3c4a, 0x5c4a6a, 0x6a4a3a, 0x3f4f6f, 0x2f3f4a, 0x8a7a5a, 0x4f5f4a, 0x9a4a4a, 0xc9b890]
const CUTS: readonly [Hair, ...Hair[]] = ['short', 'short', 'long', 'bun', 'quiff', 'afro', 'fringe', 'pigtails', 'ring', 'bald']
const SHIRTS: readonly [number, ...number[]] = [0, 0, 0, PATTERN.stripes, PATTERN.checks, PATTERN.dots, PATTERN.diamonds, PATTERN.zigzag, PATTERN.waves]

/** [height, width, belly, fitness], each give or take. */
const BUILDS: readonly [Build, ...Build[]] = [[1, 1, 0.15, 0.6], [1.14, 0.86, 0, 0.85], [0.86, 1.02, 0.25, 0.5], [0.97, 1.2, 1, 0.12], [1.12, 1.18, 0.1, 0.9], [1.04, 0.82, 0, 0.45], [0.84, 0.88, 0.05, 0.75], [1.08, 1.24, 0.85, 0.2]]
type Build = readonly [number, number, number, number]

type Walk = Pick<Gait, 'stride' | 'swing' | 'bounce' | 'waddle' | 'lean'> & { pace: number }
/** Strolling, striding, bouncing along, shuffling, strutting, marching, late for something. */
const WALKS: readonly [Walk, ...Walk[]] = [
  { pace: 1, stride: 0.5, swing: 0.45, bounce: 0.035, waddle: 0.03, lean: 0.02 },
  { pace: 1.3, stride: 0.68, swing: 0.7, bounce: 0.04, waddle: 0.02, lean: 0.07 },
  { pace: 1.1, stride: 0.55, swing: 0.6, bounce: 0.11, waddle: 0.04, lean: -0.02 },
  { pace: 0.6, stride: 0.26, swing: 0.14, bounce: 0.012, waddle: 0.05, lean: 0.24 },
  { pace: 0.9, stride: 0.56, swing: 0.55, bounce: 0.05, waddle: 0.13, lean: -0.13 },
  { pace: 1.15, stride: 0.72, swing: 1.05, bounce: 0.03, waddle: 0.01, lean: -0.04 },
  { pace: 1.6, stride: 0.5, swing: 0.35, bounce: 0.05, waddle: 0.03, lean: 0.17 },
]

export type Wear = 'street' | 'home' | 'office' | 'bed'
export interface Order { wear?: Wear; hat?: Hat; garment?: Garment; coat?: number; legs?: number; prop?: Prop; pattern?: number; shorts?: boolean; build?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; fit?: number; rain?: boolean; cold?: boolean }

/** Somebody new. Built, dressed and taught to walk, all at random, except for whatever the part calls for. */
export function somebody(r: Rng, o: Order = {}): Character {
  const [tall, wide, belly, fit] = o.build === undefined ? r.pick(BUILDS) : (BUILDS[o.build] ?? BUILDS[0]), where = o.wear ?? 'street', w = r.pick(WALKS)
  const garments: Record<Wear, readonly [Garment, ...Garment[]]> = {
    street: ['none', 'none', 'none', 'coat', 'coat', 'dress', 'dress', 'scarf', 'rucksack', 'tie', 'dungarees'],
    home: ['none', 'none', 'none', 'dress', 'apron', 'gown', 'dungarees', 'gown'],
    office: ['tie', 'tie', 'tie', 'none', 'dress', 'scarf'],
    bed: ['none', 'gown', 'none'],
  }
  const garment = o.garment ?? (o.cold && where === 'street' ? r.pick(['coat', 'scarf', 'coat', 'rucksack'] as const) : r.pick(garments[where]))
  const hat = o.hat ?? (where === 'bed' ? r.pick(['nightcap', 'nightcap', 'none'] as const) : where === 'street' ? (o.cold ? r.pick(['bobble', 'bobble', 'none', 'cap'] as const) : r.pick(['none', 'none', 'none', 'bowler', 'cap', 'sun', 'glasses', 'headphones', 'bobble'] as const)) : r.pick(['none', 'none', 'none', 'glasses', 'headphones'] as const))
  const prop = o.prop ?? (where !== 'street' ? 'none' : o.rain ? r.pick(['umbrella', 'umbrella', 'umbrella', 'case', 'none'] as const) : r.pick(['none', 'none', 'none', 'case', 'bags', 'phone', 'mug', 'balloon'] as const))
  const vary = (x: number, by: number): number => x * r.range(1 - by, 1 + by), old = w.stride < 0.3
  const formal = garment === 'coat' || garment === 'tie' || garment === 'gown', bare = !o.cold && !formal && where !== 'office'
  return {
    prop,
    look: {
      coat: o.coat ?? r.pick(COATS), legs: o.legs ?? r.pick(TROUSERS), skin: r.pick(SKINS), hair: old ? 0xdcd8d0 : r.pick(HAIR), cut: hat === 'balaclava' ? 'bald' : r.pick(CUTS), hat, garment,
      pattern: o.pattern ?? (formal ? 0 : where === 'bed' ? PATTERN.stripes : r.pick(SHIRTS)), shorts: o.shorts ?? (garment === 'dress' || (bare && r.chance(0.3))), sleeveless: bare && r.chance(0.35),
      tall: vary(tall, 0.05), wide: vary(wide, 0.06), belly: clamp(belly + r.range(-0.1, 0.15)),
    },
    gait: {
      walk: vary(1.25 * w.pace * (0.8 + fit * 0.3), 0.12), run: vary(3 + (o.fit ?? fit) * 3.2, 0.1), stride: vary(w.stride, 0.12), swing: vary(w.swing, 0.25), bounce: vary(w.bounce, 0.3),
      waddle: vary(w.waddle + belly * 0.09, 0.2), lean: w.lean - belly * 0.06, puff: 1.8 + (o.fit ?? fit) * 11,
    },
  }
}
