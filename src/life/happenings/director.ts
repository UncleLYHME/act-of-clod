import type { Rng } from '../../core/math.ts'
import { Chase } from './chase.ts'
import { HouseFire, PowerCut, Quarrel } from './indoors.ts'
import { DuckCrossing } from './ducks.ts'
import { FunRun, Robbery, RunawayCheese, StreetParty } from './onfoot.ts'
import { RogueRobot } from './robot.ts'
import type { Happening, Stage } from './stage.ts'

/** At once. Three would be a different genre. */
const MOST = 2

/** Decides what goes wrong next. Nobody has shown it a script. */
export class Director {
  readonly stage: Stage
  readonly all: readonly Happening[]
  readonly now: Happening[] = []
  /** Most recent last. The same thing twice running is a coincidence too far. */
  private readonly past: string[] = []
  private next = 2
  private flying = false
  on = true
  /** How likely something is, next to the usual 1. Depends on the hour and the weather. */
  odds: (id: string) => number = () => 1

  constructor(stage: Stage) {
    this.stage = stage
    this.all = [new Chase(stage), new Robbery(stage), new RogueRobot(stage), new HouseFire(stage), new Quarrel(stage), new DuckCrossing(stage), new FunRun(stage), new RunawayCheese(stage), new StreetParty(stage), new PowerCut(stage)]
  }

  /** The street start is already a claim, but give them time to get their bearings. */
  settleIn(): void {
    this.flying = true
    this.next = 7
  }

  start(h: Happening): boolean {
    if (this.now.includes(h) || !h.begin(this.stage.rng)) {
      if (!this.now.includes(h)) h.end()
      return false
    }
    this.now.push(h)
    this.past.push(h.id)
    if (this.past.length > 5) this.past.shift()
    this.stage.site.events.news(this.stage.rng.pick(h.news))
    return true
  }

  step(h: number): void {
    const { stage } = this, flying = stage.site.events.claimant() !== null
    // every fling deserves a plot
    if (flying && !this.flying) this.next = Math.min(this.next, 0.5)
    this.flying = flying
    stage.step(h)
    for (let i = this.now.length - 1; i >= 0; i--) {
      const e = this.now[i]
      if (!e || e.step(h)) continue
      this.now.splice(i, 1)
      e.end()
    }
    if (!this.on || (this.next -= h) > 0) return
    this.next = stage.rng.range(5, 12)
    if (this.now.length >= MOST) return
    const fresh = this.all.filter((e) => !this.past.includes(e.id))
    // not everything can happen everywhere, so ask around
    for (let i = 0; i < 4 && fresh.length; i++) {
      let k = stage.rng() * fresh.reduce((a, e) => a + this.odds(e.id), 0)
      const at = fresh.findIndex((e) => (k -= this.odds(e.id)) < 0), [e] = at < 0 ? [] : fresh.splice(at, 1)
      if (e && this.start(e)) return
    }
  }

  /** Call everything off, while the people and the cars it borrowed are still the ones it borrowed. */
  stop(): void {
    for (const e of this.now) e.end()
    this.now.length = 0
  }
  reset(r: Rng): void {
    this.stop()
    this.stage.rng = r
    this.stage.reset()
    this.flying = false
    this.next = r.range(1, 3.5)
  }
}
