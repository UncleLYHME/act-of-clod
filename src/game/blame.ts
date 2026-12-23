import type { Thing } from '../physics/thing.ts'

/** Who started it. The town has accidents of its own, and nobody is paid for those. */
export class Blame {
  /** Whatever has been hit in this fling, and whether that goes back to the claimant. */
  private readonly fault = new Map<Thing, boolean>()
  /** Something is going on that the claimant had nothing to do with. */
  aside = false

  /** Whether something that has just run into something else did so because of the claimant. */
  started(t: Thing): boolean {
    // what was standing still did not start anything
    return this.mine(t) && t.before.lengthSq() > 0.25
  }
  /** People and cars make their own mistakes until somebody flies into them. */
  mine(t: Thing): boolean {
    const { nature, offstage, wilful, rubble } = t.spec
    return this.fault.get(t) ?? (rubble || !(nature === 'moved' || offstage || wilful))
  }
  /** Once it is the claimant's fault it stays that way. */
  on(t: Thing, mine: boolean): void {
    if (mine || !this.fault.has(t)) this.fault.set(t, mine)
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
