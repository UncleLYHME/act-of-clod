import type { Thing } from '../physics/thing.ts'

/** Who started it. The town has accidents of its own, and nobody is paid for those. */
export class Blame {
  /** Whatever has been hit, and whether that goes back to the claimant. */
  private readonly fault = new Map<Thing, boolean>()
  /** Something is going on that the claimant had nothing to do with. */
  aside = false
  /** Something came down that the claimant had nothing to do with, so whatever is rolling about has that to thank. */
  havoc = false

  /** Whether two things have run into each other because of the claimant. */
  between(a: Thing, b: Thing): boolean {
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
    return this.fault.get(t) ?? (!this.havoc && (rubble || !(nature === 'moved' || offstage || wilful)))
  }
  /** Once it is the claimant's fault it stays that way. */
  on(t: Thing, mine: boolean): void {
    if (mine || !this.fault.has(t)) this.fault.set(t, mine)
  }
  /** Two things touched, and neither of them because of the claimant. However gently: what somebody nudges off a pile is on them, and so is whatever that rolls into. */
  brush(a: Thing, b: Thing): void {
    for (const [t, by] of [[a, b], [b, a]] as const) if (t.spec.nature !== 'fixed' && by.before.lengthSq() > 0.04 && !this.mine(by)) this.on(t, false)
  }
  /** Another fling in the same town. What somebody else did stays theirs, and so does whatever that has set moving. `falling` if it is not over yet. */
  next(things: readonly Thing[], falling: boolean): void {
    for (const [t, mine] of this.fault) if (mine) this.fault.delete(t)
    if (!this.havoc) return
    for (const t of things) if (t.moving) this.on(t, false)
    this.havoc = falling
  }
  /** The town has been mended. */
  clear(): void {
    this.fault.clear()
    this.havoc = false
  }
  /** It came loose, or was thrown, because of whatever is going on. Lumps are used again and again, so those start afresh. */
  freed(t: Thing): void {
    if (t.spec.rubble) this.fault.delete(t)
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
