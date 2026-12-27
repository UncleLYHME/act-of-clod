import type { Thing } from '../physics/thing.ts'

/** Who started it. The town has accidents of its own, and nobody is paid for those. */
export class Blame {
  /** A prop someone else has begun to push can still belong to the
   * claimant until the current fling ends. Then the town takes over. */
  private readonly fault = new Map<Thing, boolean | 'untilNext'>()
  /** A walk may last hours. A loose prop rolling away on its own isn't evidence of a hit. */
  private walking = false
  /** Something is going on that the claimant had nothing to do with. */
  aside = false
  /** Something came down that the claimant had nothing to do with, so whatever is rolling about has that to thank. */
  havoc = false

  /** Whether two things have run into each other because of the claimant. */
  private between(a: Thing, b: Thing): boolean {
    return this.started(a, b) || this.started(b, a)
  }
  private started(t: Thing, other: Thing): boolean {
    const v = t.before.lengthSq()
    // what was standing still did not start anything, and nor did what only happened to be rolling when somebody else's came along faster
    return this.mine(t) && v > 0.25 && (this.fault.has(t) || this.mine(other) || v > other.before.lengthSq())
  }
  /** People and cars make their own mistakes until somebody flies into them. */
  mine(t: Thing): boolean {
    const { nature, offstage, wilful, rubble } = t.spec
    const fault = this.fault.get(t)
    if (fault !== undefined) return fault !== false
    return !this.havoc && (rubble || !(this.walking || nature === 'moved' || offstage || wilful))
  }
  /** Once it is the claimant's fault it stays that way. */
  on(t: Thing, mine: boolean): void {
    if (mine || !this.fault.has(t)) this.fault.set(t, mine)
  }
  /**
   * Two things touched, however gently: what somebody nudges off a pile is on them, and so is whatever that rolls into.
   * Says whether it was because of the claimant. `over` if there is no fling to pay for it, so what the last one did to them no longer counts.
   */
  touch(a: Thing, b: Thing, over = false): boolean {
    const mine = this.between(a, b)
    for (const [t, by] of [[a, b], [b, a]] as const) {
      const v = by.before.lengthSq()
      if (t.spec.nature === 'fixed') continue
      if (v < .04) {
        // A pedestrian or driver may pause against a prop before pushing.
        // Rapier won't report the continuing contact when they set off.
        if (by.spec.nature === 'moved' && t.spec.nature === 'loose' && t.before.lengthSq() < .04 && !this.mine(by)) {
          this.fault.set(t, !over && this.fault.get(t) ? 'untilNext' : false)
        }
        continue
      }
      const first = v > t.before.lengthSq()
      if (this.mine(by)) {
        const cause = this.fault.get(by)
        if (mine && first && !over && (this.walking || cause)) this.push(t, cause === 'untilNext')
      } else if (over && first) this.fault.set(t, false)
      else if (!mine) this.on(t, false)
    }
    return mine
  }
  /** Record a shove even on the first contact of a walk. People still go where they like. */
  push(t: Thing, temporary = false): void {
    if (t.spec.nature === 'moved' || (!this.walking && !this.fault.has(t))) return
    // A nudge can pass on the remainder of a claim, but can't extend it
    // or shorten the credit from a separate hit by the player.
    if (!temporary || this.fault.get(t) !== true) this.fault.set(t, temporary ? 'untilNext' : true)
  }
  /** Another fling in the same town. What somebody else did stays theirs, and so does whatever that has set moving. `falling` if it is not over yet. */
  next(things: readonly Thing[], falling: boolean, walking = false): void {
    this.walking = walking
    for (const [t, mine] of this.fault) {
      if (mine === 'untilNext') this.fault.set(t, false)
      else if (mine) this.fault.delete(t)
    }
    if (!this.havoc) return
    for (const t of things) if (t.moving) this.on(t, false)
    this.havoc = falling
  }
  /** The town has been mended. */
  clear(): void {
    this.fault.clear()
    this.walking = false
    this.havoc = false
  }
  /** A new appearance of a pooled object starts afresh. Loosening the same object preserves its history. */
  freed(t: Thing): void {
    if (t.state === 'home' && (t.spec.rubble || t.spec.offstage || t.spec.wilful)) this.fault.delete(t)
    if (this.aside) this.on(t, false)
  }
  /** Does it either way, but only pays if it is `mine`. */
  during(mine: boolean, job: () => void): void {
    const was = this.aside
    this.aside = !mine
    job()
    this.aside = was
  }
}

/** Time in the air. */
export class Loft {
  best = 0
  /** Seconds since anything held them up, and how long something has. */
  private aloft = 0
  private level = 0

  step(up: number, dt: number): void {
    // nobody hangs at the same height for this long unless something is underneath
    this.level = Math.abs(up) < 0.9 ? this.level + dt : 0
    this.aloft = this.level > 0.35 ? 0 : this.aloft + dt
    this.best = Math.max(this.best, this.aloft - this.level)
  }
  land(): void {
    this.aloft = 0
  }
}
