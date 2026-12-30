import type { Vector3 } from 'three'

/** One patch per hand's breadth. The same discs feed the wet paint,
 * the reach test and the fire, including where two strokes meet. */
export const MAX_PATCHES = 160
export const BURN_TIME = 1.48
const STEP = .182, SPEED = 2.65, POOL = .435
const MIN_SPRAY = 24, MAX_SPRAY = MAX_PATCHES - 48

export interface Patch {
  readonly at: Vector3
  radius: number
  /** Arrival time of the spark. Infinity while still wet. */
  lit: number
  /** A fresh pour can keep an existing flame alive. */
  until: number
  started: boolean
  mine: boolean
  spray?: boolean
}

type Clear = (from: Vector3, to: Vector3) => boolean

export class Spill {
  readonly patches: Patch[] = []
  /** A jet must not evict the very spot the player is reaching for. */
  target?: Patch
  private readonly clear: Clear
  private until = 0
  time = 0
  dirty = false

  constructor(clear: Clear = () => true) { this.clear = clear }

  get burning(): boolean { return this.time < this.until }

  reset(): void {
    this.patches.length = 0
    this.target = undefined
    this.until = this.time = 0
    this.dirty = true
  }

  nearest(at: Vector3, reach: number): Patch | undefined {
    return this.find(at, reach, false)
  }

  private find(at: Vector3, reach: number, pouring: boolean): Patch | undefined {
    let best = reach * reach, found: Patch | undefined
    for (const p of this.patches) {
      if (p.lit !== Infinity && (!pouring || p.until <= this.time)) continue
      const d = p.at.distanceToSquared(at)
      if (d < best && this.clear(at, p.at)) {
        best = d
        found = p
      }
    }
    return found
  }

  pour(at: Vector3, h: number, spray = false): Patch | undefined {
    let patch = this.find(at, spray ? .362 : STEP, true)
    if (!patch) {
      // Reserve space for both sources. A long trail must still allow a
      // new leak to pool, even if the player has filled every slot.
      let splashes = 0
      if (spray) for (const p of this.patches) if (p.spray) splashes++
      if (this.patches.length >= MAX_PATCHES || splashes >= MAX_SPRAY) {
        let i = this.patches.findIndex(p => this.time >= p.until && (splashes < MAX_SPRAY || p.spray))
        if (i < 0 && (!spray || splashes >= MIN_SPRAY)) {
          i = this.patches.findIndex(p => p !== this.target && p.spray && p.lit === Infinity)
        }
        if (i < 0 && (!spray || splashes < MIN_SPRAY)) {
          i = this.patches.findIndex(p => p !== this.target && p.lit === Infinity)
        }
        if (i < 0) return
        this.patches.splice(i, 1)
      }
      patch = { at: at.clone(), spray, radius: spray ? .272 : .183, lit: Infinity, until: Infinity, started: false, mine: true }
      this.patches.push(patch)
    } else if (patch.started) {
      // Do not keep sparking or stacking flames under a stationary jet.
      patch.until = this.time + BURN_TIME
      this.until = Math.max(this.until, patch.until)
    }
    if (!spray) patch.spray = false
    if (patch.radius >= POOL) return patch
    patch.radius = Math.min(POOL, patch.radius + h * .147)
    this.dirty = true
    if (this.burning) {
      for (const p of this.patches) {
        if (patch.started) this.spread(patch, p, this.time)
        else if (p.started && this.time < p.until) this.spread(p, patch, this.time)
      }
    }
    return patch
  }

  light(patch: Patch, mine = true): boolean {
    if (patch.lit !== Infinity || !this.patches.includes(patch)) return false
    this.schedule(patch, this.time, mine)
    return true
  }

  private schedule(p: Patch, at: number, mine: boolean): void {
    p.lit = at
    p.mine = mine
    p.until = at + BURN_TIME
    this.until = Math.max(this.until, p.until)
  }

  private spread(from: Patch, to: Patch, time: number): void {
    if (to.lit <= time) return
    const d = from.at.distanceTo(to.at)
    const arrival = time + d / SPEED
    if (d <= from.radius + to.radius && arrival < to.lit && this.clear(from.at, to.at)) {
      this.schedule(to, arrival, from.mine)
    }
  }

  step(h: number, catchFire: (patch: Patch) => void): void {
    const active = this.burning
    this.time += h
    if (!active) return
    // Process arrivals by time, not by paint order or frame rate.
    for (;;) {
      let front: Patch | undefined
      for (const p of this.patches) {
        if (!p.started && p.lit <= this.time && (!front || p.lit < front.lit)) front = p
      }
      if (!front) break
      front.started = this.dirty = true
      for (const p of this.patches) this.spread(front, p, front.lit)
      catchFire(front)
    }
  }
}
