import { clamp } from '../core/math.ts'
import { aggravation, type Wear } from './wear.ts'
import type { Cover } from './cover.ts'

export const PARTS = ['head', 'chest', 'pelvis', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'shinL', 'shinR'] as const
export type Part = (typeof PARTS)[number]

export const PART_NAMES: Record<Part, string> = {
  head: 'Head', chest: 'Ribs', pelvis: 'Backside', armL: 'Left funny bone', armR: 'Right funny bone',
  foreL: 'Left wrist', foreR: 'Right wrist', thighL: 'Left thigh', thighR: 'Right thigh', shinL: 'Left shin', shinR: 'Right shin',
}

/** One thing in town, as the claims department sees it. */
export interface Insured {
  id: number
  name: string
  cover: Cover
  value: number
}

export type LineKind = 'impact' | 'knockon' | 'feat'
export interface Line {
  kind: LineKind
  text: string
  amount: number
  chain: number
  /** What it happened to, for the picture. Null for style. */
  cover: Cover | null
  /** True when this was a new link in the chain. */
  linked: boolean
}

export type Verdict = { stamp: string; note: string; tier: 0 | 1 | 2 | 3 | 4 }

/** Seconds without a new object before a chain of events ends. */
export const CHAIN_WINDOW = 2.6
const MIN_IMPACT = 2.5
const NEWS = 24
/** Everybody is covered for everything, and generously. */
const COVERED = 1.6
/** The third claim for the same bin is fraud. */
const REPEAT = [1, 0.4, 0.15] as const

export const CHAIN_AWARDS = [
  { links: 5, pay: 250, name: 'Paper trail' },
  { links: 12, pay: 1000, name: 'Class action' },
  { links: 25, pay: 3500, name: 'Bank holiday' },
] as const

export const chainMultiplier = (n: number): number => 1 + Math.min(n > 0 ? n - 1 : 0, 16) * 0.25

/**
 * One fling's paperwork. No rendering and no physics in here: the game reports what touched what and how hard,
 * this decides what it is worth.
 */
export class Claim {
  readonly lines: Line[] = []
  readonly hurt = new Map<Part, number>()
  readonly touched = new Map<number, number>()
  readonly covers = new Map<Cover, number>()
  total = 0
  chain = 0
  bestChain = 0
  chainLeft = 0
  hardest = 0

  private consequences = 0
  /** Old injuries, which make new ones dearer. */
  private readonly wear: Wear

  constructor(wear: Wear = {}) {
    this.wear = wear
  }

  /** Share of the damage that is paid for. Flings are paid in full. */
  rate = 1

  tick(dt: number): void {
    if (this.chainLeft <= 0) return
    this.chainLeft -= dt
    if (this.chainLeft <= 0) this.chain = 0
  }

  /** A body part met an object at `speed` m/s of sudden change. Returns the new line, if it is worth writing down. */
  impact(part: Part, thing: Insured, speed: number): Line | null {
    if (speed < MIN_IMPACT) return null
    this.hardest = Math.max(this.hardest, speed)
    this.hurt.set(part, (this.hurt.get(part) ?? 0) + speed)
    const seen = this.touched.get(thing.id) ?? 0
    const repeat = REPEAT[seen]
    if (repeat === undefined) return null
    const linked = seen === 0
    if (linked) this.link(thing.cover)
    else if (this.chain > 0) this.chainLeft = CHAIN_WINDOW
    this.touched.set(thing.id, seen + 1)
    const worth = thing.value * repeat * clamp(speed / 12, 0.35, 2.5) * aggravation(this.wear[part])
    return this.write('impact', `${PART_NAMES[part]} v. ${thing.name}`, worth * COVERED, thing.cover, linked)
  }

  /** Indirect damage and the rooms visited along the way count once each. */
  knockOn(thing: Insured, speed: number, description?: string): Line | null {
    if (speed < MIN_IMPACT || this.touched.has(thing.id)) return null
    this.touched.set(thing.id, 1)
    this.link(thing.cover)
    // a whole hotel lands at once; the first two dozen items are news, the rest is a list
    const news = Math.min(1, NEWS / ++this.consequences)
    return this.write('knockon', description ?? `${thing.name}, consequential`, thing.value * 0.6 * news * clamp(speed / 10, 0.4, 1.5) * COVERED, thing.cover, true)
  }

  /** Style and stunts are paid as they are. */
  feat(text: string, amount: number): Line {
    return this.write('feat', text, amount, null, false)
  }

  private link(cover: Cover): void {
    this.chain++
    this.chainLeft = CHAIN_WINDOW
    this.bestChain = Math.max(this.bestChain, this.chain)
    this.covers.set(cover, (this.covers.get(cover) ?? 0) + 1)
  }

  private write(kind: LineKind, text: string, worth: number, cover: Cover | null, linked: boolean): Line {
    const chained = kind === 'feat' ? 1 : chainMultiplier(this.chain)
    const amount = Math.round((worth * chained * (kind === 'feat' ? 1 : this.rate)) / 5) * 5
    const line: Line = { kind, text, amount, chain: this.chain, cover, linked }
    this.lines.push(line)
    this.total += amount
    return line
  }

  verdict(payout = this.total): Verdict {
    if (payout >= 150000) return { stamp: 'Under investigation', note: 'Nobody is this unlucky.', tier: 4 }
    if (payout >= 60000) return { stamp: 'Fast-tracked', note: 'Paid in full, to make it stop.', tier: 3 }
    if (payout >= 20000) return { stamp: 'Approved', note: 'The adjuster winced twice.', tier: 2 }
    if (payout >= 4000) return { stamp: 'Settled', note: 'Some of this looked deliberate.', tier: 1 }
    if (payout > 0) return { stamp: 'Paid', note: 'From the office biscuit tin.', tier: 1 }
    return { stamp: 'Denied', note: 'Insufficient suffering.', tier: 0 }
  }
}
